# Copyright 2026 Akretion
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl).

from unittest import mock
from odoo.tests.common import TransactionCase
from odoo.exceptions import UserError

class TestSpreadsheetAi(TransactionCase):
    def setUp(self):
        super().setUp()
        self.env['ir.config_parameter'].sudo().set_param('ai.google_key', 'test_key')

    def test_execute_ai(self):
        prompt = "Summarize this."
        cell_content = "Some value"
        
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
                ok=True,
                json=lambda: expected_response_json
            )
            
            result = self.env["spreadsheet.ai"].execute_ai(prompt, cell_content)
            
            mock_post.assert_called_once()
            
            # Check payload structure
            args, kwargs = mock_post.call_args
            payload = kwargs.get('json')
            params = kwargs.get('params')
            
            self.assertEqual(params['key'], 'test_key')
            self.assertIn('contents', payload)
            self.assertEqual(payload['contents'][0]['parts'][0]['text'], f"{prompt}\n\nContext Cell Content:\n{cell_content}")
            
            # Check result
            self.assertEqual(result, {'text': "This is the summary."})

    def test_missing_api_key(self):
        self.env['ir.config_parameter'].sudo().set_param('ai.google_key', False)
        # Ensure env var is also missing
        with mock.patch.dict("os.environ", {}, clear=True):
            with self.assertRaises(UserError):
                self.env["spreadsheet.ai"].execute_ai("Test")

    def test_env_var_fallback(self):
        self.env['ir.config_parameter'].sudo().set_param('ai.google_key', False)
        
        expected_response_json = {
            'candidates': [{
                'content': {
                    'parts': [{
                        'text': 'Env var works.'
                    }]
                }
            }]
        }
        
        with mock.patch.dict("os.environ", {"GEMINI_API_KEY": "env_key"}), \
             mock.patch("requests.post") as mock_post:
            
            mock_post.return_value = mock.Mock(
                status_code=200,
                ok=True,
                json=lambda: expected_response_json
            )
            
            result = self.env["spreadsheet.ai"].execute_ai("Test")
            
            # Check if env key was used
            args, kwargs = mock_post.call_args
            params = kwargs.get('params')
            self.assertEqual(params['key'], 'env_key')
            self.assertEqual(result, {'text': "Env var works."})