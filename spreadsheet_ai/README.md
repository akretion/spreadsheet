# Spreadsheet AI

This module integrates AI capabilities into Odoo Spreadsheet using the OCA AI Bridge.

## Features

- AI Assistant side panel in Odoo Spreadsheet.
- Ask questions about the current cell or general questions.
- Insert AI responses directly into the active spreadsheet cell.
- Configurable AI bridges via the AI Bridge menu.

## Configuration

1. Go to **Settings** > **AI Bridge**.
2. Create or select a bridge with **Usage**: `Spreadsheet`.
3. Set the **Payload Type** to `Gemini` (for direct Google API) or `Spreadsheet` (for generic bridges).
4. Set the **Result Type** to `Text Content`.
5. Provide your **URL** (e.g., https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent) and **API Key**.

## Usage

1. Open any Spreadsheet in Odoo.
2. Go to the **Data** menu and select **AI Assistant**.
3. Type your prompt in the side panel and click **Ask AI**.
4. Use **Insert into Active Cell** to put the response into your sheet.
