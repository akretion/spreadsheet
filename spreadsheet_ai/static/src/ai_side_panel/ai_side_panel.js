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

    async onAskAI() {
        if (!this.state.prompt) return;
        this.state.loading = true;
        this.state.response = "";
        
        try {
            const activeCell = this.env.model.getters.getActiveCell();
            const cellValue = activeCell ? activeCell.content : "";
            
            console.log("Spreadsheet AI: Calling execute_spreadsheet_ai", { prompt: this.state.prompt, cellValue });

            const result = await this.orm.call("ai.bridge", "execute_spreadsheet_ai", [], {
                prompt: this.state.prompt,
                cell_content: cellValue,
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

