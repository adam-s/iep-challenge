/**
 * Global typing for the `window.app` bridge exposed by
 * `electron/preload.cjs`. Available inside the Electron renderer; in
 * the dev browser the object is undefined and callers must guard.
 */

export type PairInfo = {
  pairCode: string;
  ephemeralPubKey: string;
  url: string;
};

export type ExportReportPDFArgs = {
  templateId: string;
  params?: Record<string, string>;
  suggestedName?: string;
};

export type ExportReportPDFResult = {
  ok: boolean;
  canceled?: boolean;
  path?: string;
};

declare global {
  interface Window {
    app?: {
      platform: NodeJS.Platform;
      createPair: () => Promise<PairInfo>;
      exportReportPDF: (args: ExportReportPDFArgs) => Promise<ExportReportPDFResult>;
    };
    /**
     * Flipped by the print route once `document.fonts.ready` resolves
     * and the chart has laid out. The Electron main process polls for
     * this before calling `printToPDF`.
     */
    __PRINT_READY?: boolean;
  }
}
