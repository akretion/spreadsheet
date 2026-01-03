{
    "name": "Spreadsheet AI",
    "version": "18.0.1.0.0",
    "category": "Productivity",
    "summary": "AI Assistant for Odoo Spreadsheet",
    "author": "Akretion, Odoo Community Association (OCA)",
    "website": "https://github.com/OCA/spreadsheet",
    "license": "LGPL-3",
    "depends": [
        "spreadsheet",
        "spreadsheet_oca",
    ],
    "assets": {
        "spreadsheet.o_spreadsheet": [
            "spreadsheet_ai/static/src/**/*.js",
            "spreadsheet_ai/static/src/**/*.xml",
        ],
    },
    "data": [],
    "installable": True,
    "application": False,
}