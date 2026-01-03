import * as spreadsheet from "@odoo/o-spreadsheet";
import { _t } from "@web/core/l10n/translation";
import { Component, useState, markup } from "@odoo/owl";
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

    get selection() {
        const sheetId = this.env.model.getters.getActiveSheetId();
        const zones = this.env.model.getters.getSelectedZones();
        
        if (zones.length === 0) {
             return { description: _t("No Selection"), content: "" };
        }

        // Check if single cell
        const isSingleCell = zones.length === 1 && 
                             zones[0].left === zones[0].right && 
                             zones[0].top === zones[0].bottom;
        
        if (isSingleCell) {
             const activeCell = this.env.model.getters.getActiveCell();
             const content = activeCell ? activeCell.content : "";
             // Try to get XC if available, otherwise just say Active Cell
             let xc = "";
             try {
                xc = this.env.model.getters.getActiveCellXC();
             } catch (e) { }
             
             return { 
                 description: xc ? _t("Active Cell (%s)", xc) : _t("Active Cell"), 
                 content: content 
             };
        }

        // Multiple cells
        let descriptions = [];
        try {
            descriptions = zones.map(z => this.env.model.getters.zoneToXC(sheetId, z));
        } catch (e) {
            descriptions = [_t("Selected Range")];
        }
        
        const description = descriptions.join(", ");
        
        let contentRows = [];
        for (const zone of zones) {
             for (let row = zone.top; row <= zone.bottom; row++) {
                let rowData = [];
                for (let col = zone.left; col <= zone.right; col++) {
                    const evaluated = this.env.model.getters.getEvaluatedCell({sheetId, col, row});
                    let val = evaluated ? evaluated.formattedValue : "";
                    if (val === undefined || val === null) val = "";
                    rowData.push(val);
                }
                contentRows.push(rowData.join("\t"));
             }
        }
        
        return { description, content: contentRows.join("\n") };
    }

    get formattedResponse() {
        if (!this.state.response) return "";
        let text = this.state.response;

        // Basic escaping
        text = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

        // Bold (**text**)
        text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
        
        // Italic (*text*)
        text = text.replace(/\*(.*?)\*/g, "<em>$1</em>");

        // Headers
        text = text.replace(/^### (.*$)/gm, "<h5>$1</h5>");
        text = text.replace(/^## (.*$)/gm, "<h4>$1</h4>");
        text = text.replace(/^# (.*$)/gm, "<h3>$1</h3>");
        
        // Lists
        text = text.replace(/^\s*-\s+(.*)$/gm, "<li>$1</li>");
        // Wrap lists (simple heuristic: if we have <li>, wrap lines)
        // This is tricky with simple regex, so just bullet points will do for now.
        
        // Newlines
        text = text.replace(/\n/g, "<br/>");
        
        return markup(text);
    }

    get activeCellValue() {
        // Kept for backward compatibility with template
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
            console.log("Spreadsheet AI: Calling execute_ai", { prompt, cellContent });

            const result = await this.orm.call("spreadsheet.ai", "execute_ai", [], {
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
        // Use the smart selection content (range or single cell)
        const selection = this.selection;
        await this._callAI(this.state.prompt, selection.content);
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

    async copyToClipboard() {
        if (!this.state.response) return;
        try {
            await navigator.clipboard.writeText(this.state.response);
            // We could add a "Copied!" toast here if we wanted to be fancy
        } catch (err) {
            console.error("Failed to copy text: ", err);
        }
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

