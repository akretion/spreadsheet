# Copyright 2026 Akretion
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl).

import requests
import json
import logging
import os
from odoo import models, api, _
from odoo.exceptions import UserError

_logger = logging.getLogger(__name__)

class SpreadsheetAI(models.Model):
    _name = "spreadsheet.ai"
    _description = "Spreadsheet AI Helper"

    @api.model
    def execute_ai(self, prompt, cell_content=None):
        api_key = self.env['ir.config_parameter'].sudo().get_param('ai.google_key')
        if not api_key:
            api_key = os.environ.get('GEMINI_API_KEY')
        
        if not api_key:
            raise UserError(_("Google AI API key is not configured. Please set 'ai.google_key' in System Parameters or GEMINI_API_KEY environment variable."))

        url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
        
        full_prompt = prompt or ""
        if cell_content:
            full_prompt += f"\n\nContext Cell Content:\n{cell_content}"

        payload = {
            "contents": [{
                "parts": [{
                    "text": full_prompt
                }]
            }]
        }
        
        params = {"key": api_key}
        
        try:
            _logger.info(f"Spreadsheet AI: Calling Gemini API at {url}")
            response = requests.post(url, json=payload, params=params, timeout=30)
            
            if not response.ok:
                _logger.error(f"Spreadsheet AI: Gemini API Error: {response.status_code} - {response.text}")
                try:
                    error_json = response.json()
                    error_msg = error_json.get('error', {}).get('message', response.text)
                except Exception:
                    error_msg = response.text
                raise UserError(_("AI Service Error: %s", error_msg))

            resp_json = response.json()
            # Extract text from Gemini response: candidates[0].content.parts[0].text
            generated_text = ""
            try:
                generated_text = resp_json['candidates'][0]['content']['parts'][0]['text']
            except (KeyError, IndexError, TypeError):
                _logger.warning(f"Spreadsheet AI: Unexpected response format: {resp_json}")
                generated_text = str(resp_json)
            
            return {'text': generated_text}
            
        except requests.exceptions.RequestException as e:
            _logger.exception("Spreadsheet AI: Network error during execution")
            raise UserError(_("Network error connecting to AI service: %s", str(e)))
        except Exception as e:
            _logger.exception("Spreadsheet AI: Exception during execution")
            raise UserError(str(e))