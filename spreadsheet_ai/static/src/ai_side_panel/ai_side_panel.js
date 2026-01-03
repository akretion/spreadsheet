import * as spreadsheet from "@odoo/o-spreadsheet";
import { _t } from "@web/core/l10n/translation";
import { Component, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";

const { sidePanelRegistry, topbarMenuRegistry } = spreadsheet.registries;

console.log("Spreadsheet AI: Loading AI Side Panel...", { sidePanelRegistry, topbarMenuRegistry });

export class AISidePanel extends Component {
    static template = "spreadsheet_ai.AISidePanel";

    setup() {
        this.orm = useService("orm");
        this.state = useState({
            prompt: "",
            response: "",
            loading: false,
        });
    }

    get activeCellValue() {
        const activeCell = this.env.model.getters.getActiveCell();
        return activeCell ? activeCell.content : "";
    }

    isFormula(value) {
        return typeof value === "string" && value.startsWith("=");
    }

    async _callAI(prompt, cellContent = null) {
        this.state.loading = true;
        this.state.response = "";
        
        try {
            console.log("Spreadsheet AI: Calling execute_spreadsheet_ai", { prompt, cellContent });

            const result = await this.orm.call("ai.bridge", "execute_spreadsheet_ai", [], {
                prompt: prompt,
                cell_content: cellContent,
            });
            
            console.log("Spreadsheet AI: Result received", result);

            if (result && result.text) {
                this.state.response = result.text;
            } else if (typeof result === "string") {
                this.state.response = result;
            } else {
                this.state.response = JSON.stringify(result);
            }
        } catch (error) {
            console.error("Spreadsheet AI: Error calling AI", error);
            this.state.response = _t("Error calling AI: ") + (error.message || error.data?.message || JSON.stringify(error));
        } finally {
            this.state.loading = false;
        }
    }

    async onAskAI() {
        if (!this.state.prompt) return;
        const cellValue = this.activeCellValue;
        await this._callAI(this.state.prompt, cellValue);
    }

    async onGenerateFormula() {
        if (!this.state.prompt) return;
        const prompt = `Write an Odoo Spreadsheet formula for the following request. Return ONLY the formula text, starting with '='. Do not include any explanation or markdown formatting.\n\nRequest: ${this.state.prompt}`;
        // We don't send cell content for generation to avoid confusing the model, unless context is needed? 
        // Better to strictly follow the prompt.
        await this._callAI(prompt);
    }

    async onExplainFormula() {
        const cellValue = this.activeCellValue;
        if (!this.isFormula(cellValue)) {
            this.state.response = _t("The active cell does not contain a formula.");
            return;
        }
        const prompt = `Explain the following Odoo Spreadsheet formula in simple terms:\n\n${cellValue}`;
        await this._callAI(prompt);
    }

    insertIntoCell() {
        const sheetId = this.env.model.getters.getActiveSheetId();
        const { col, row } = this.env.model.getters.getActivePosition();
        this.env.model.dispatch("UPDATE_CELL", {
            sheetId,
            col,
            row,
            content: this.state.response,
        });
    }
}

sidePanelRegistry.add("AISidePanel", {
    title: _t("AI Assistant"),
    Body: AISidePanel,
});

// Ensure the "Data" and "File" menus are available in the registry
if (!topbarMenuRegistry.contains("data")) {
    topbarMenuRegistry.add("data", { name: _t("Data"), sequence: 50 });
}
if (!topbarMenuRegistry.contains("file")) {
    topbarMenuRegistry.add("file", { name: _t("File"), sequence: 10 });
}

topbarMenuRegistry.addChild("ai_assistant_data", ["data"], {
    name: _t("AI Assistant"),
    execute: (env) => {
        console.log("Opening AI Side Panel");
        env.openSidePanel("AISidePanel", {});
    },
    sequence: 100,
});

topbarMenuRegistry.addChild("ai_assistant_file", ["file"], {
    name: _t("AI Assistant"),
    execute: (env) => {
        console.log("Opening AI Side Panel");
        env.openSidePanel("AISidePanel", {});
    },
    sequence: 1000,
});

