import type { components } from "@mansou/contracts";
export type SourceInstallStage = components["schemas"]["SourceInstallStage"];
export type SourceProgress = (stage: SourceInstallStage) => void | Promise<void>;
export type SourceBatchEvent = components["schemas"]["SourceBatchEvent"];
export type RepositorySource = {
  originalKey?: string;
  subscriptionId?: string;
  subscriptionName?: string;
  installId?: string;
  key?: string;
  name: string;
  url?: string;
  filename?: string;
  fileName?: string;
  version: string;
  description?: string;
};
