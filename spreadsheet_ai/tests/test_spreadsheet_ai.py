# Copyright 2026 Akretion
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl).

from unittest import mock
from odoo.tests.common import TransactionCase

class TestSpreadsheetAi(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.bridge = cls.env["ai.bridge"].create({
            "name": "Spreadsheet Gemini",
            "url": "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
            "usage": "spreadsheet",
            "payload_type": "gemini",
            "result_type": "text",
            "result_kind": "immediate",
            "api_key": "test_key",
        })

    def test_execute_spreadsheet_ai(self):
        prompt = "Summarize this."
        cell_content = "Some value"
        context = {"active_id": 1}
        
        # Mock Gemini response structure
        expected_response_json = {
            'candidates': [{
                'content': {
                    'parts': [{
                        'text': 'This is the summary.'
                    }]
                }
            }]
        }
        
        with mock.patch("requests.post") as mock_post:
            mock_post.return_value = mock.Mock(
                status_code=200,
                json=lambda: expected_response_json
            )
            mock_post.return_value.content = b'{"candidates": [{"content": {"parts": [{"text": "This is the summary."}]}}]}'
            
            result = self.env["ai.bridge"].execute_spreadsheet_ai(
                self.bridge.id, prompt, cell_content, context
            )
            
            mock_post.assert_called_once()
            
            # Check payload structure
            args, kwargs = mock_post.call_args
            payload = kwargs.get('json')
            self.assertIn('contents', payload)
            self.assertEqual(payload['contents'][0]['parts'][0]['text'], f"{prompt}\n\nContext Cell Content:\n{cell_content}")
            
            # Check result
            self.assertEqual(result, "This is the summary.")
