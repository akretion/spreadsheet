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
        "ai_oca_bridge",
    ],
    "assets": {
        "spreadsheet.o_spreadsheet": [
            "spreadsheet_ai/static/src/**/*.js",
            "spreadsheet_ai/static/src/**/*.xml",
        ],
    },
    "data": [
        "data/ai_bridge_data.xml",
        "views/ai_bridge_views.xml",
    ],
    "installable": True,
    "application": False,
}
