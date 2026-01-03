# Copyright 2026 Akretion
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl).

import requests
from odoo import models, fields, api, _

class AiBridgeSpreadsheet(models.Model):
    _inherit = "ai.bridge"

    usage = fields.Selection(
        selection_add=[("spreadsheet", "Spreadsheet")],
        ondelete={"spreadsheet": "set default"},
    )

    payload_type = fields.Selection(
        selection_add=[
            ("spreadsheet", "Spreadsheet"),
            ("gemini", "Gemini"),
        ],
        ondelete={"spreadsheet": "set default", "gemini": "set default"},
    )

    result_type = fields.Selection(
        selection_add=[("text", "Text Content")],
        ondelete={"text": "set default"},
    )

    # Generic API Key field that can be used by various providers (Gemini, OpenAI, etc.)
    api_key = fields.Char(string="API Key", groups="base.group_system")

    def _prepare_payload_spreadsheet(self, prompt=None, cell_content=None, context=None, **kwargs):
        return {
            "prompt": prompt,
            "cell_content": cell_content,
            "context": context or {},
        }
    
    def _prepare_payload_gemini(self, prompt=None, cell_content=None, context=None, **kwargs):
        full_prompt = prompt or ""
        if cell_content:
            full_prompt += f"\n\nContext Cell Content:\n{cell_content}"
        
        return {
            "contents": [{
                "parts": [{
                    "text": full_prompt
                }]
            }]
        }

    @api.model
    def execute_spreadsheet_ai(self, bridge_id=None, prompt=None, cell_content=None, context=None):
        if not bridge_id:
            bridge = self.search([("usage", "=", "spreadsheet"), ("active", "=", True)], limit=1)
        else:
            bridge = self.browse(bridge_id)
        
        if not bridge:
            raise models.ValidationError(_("No active AI bridge found for spreadsheet usage."))
            
        bridge.ensure_one()
        
        execution = self.env["ai.bridge.execution"].sudo().create({
            "ai_bridge_id": bridge.id,
        })
        
        result = execution._execute(prompt=prompt, cell_content=cell_content, context=context)
        return result


import logging
_logger = logging.getLogger(__name__)

class AiBridgeExecutionSpreadsheet(models.Model):
    _inherit = "ai.bridge.execution"

    def _execute(self, **kwargs):
        if self.ai_bridge_id.payload_type == "gemini":
            return self._execute_gemini(**kwargs)
        return super()._execute(**kwargs)

    def _execute_gemini(self, **kwargs):
        self.ensure_one()
        payload = self.ai_bridge_id._prepare_payload(**kwargs)
        self.payload = payload
        
        url = self.ai_bridge_id.url
        if not url:
            # Default to Gemini 2.0 Flash if no URL is provided
            url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
        
        api_key = self.ai_bridge_id.sudo().api_key
        if not api_key:
             raise models.ValidationError(_("API Key is missing on the bridge."))

        params = {"key": api_key}
        
        try:
            _logger.info(f"Spreadsheet AI: Calling Gemini API at {url}")
            response = requests.post(url, json=payload, params=params, timeout=30)
            self.result = response.content
            
            if not response.ok:
                _logger.error(f"Spreadsheet AI: Gemini API Error: {response.status_code} - {response.text}")
                
            response.raise_for_status()
            self.state = "done"
            
            resp_json = response.json()
            # Extract text from Gemini response: candidates[0].content.parts[0].text
            generated_text = ""
            try:
                generated_text = resp_json['candidates'][0]['content']['parts'][0]['text']
            except (KeyError, IndexError):
                generated_text = str(resp_json)
            
            return self._process_response(generated_text)
        except Exception as e:
            self.state = "error"
            self.error = str(e)
            _logger.exception("Spreadsheet AI: Exception during execution")
            raise

    def _process_response_text(self, response):
        return response
