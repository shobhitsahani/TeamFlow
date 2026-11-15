export interface ClientConfig {
  apiUrl: string;
  apiKey: string;
  orgId: string;
}

export function loadConfig(): ClientConfig {
  const apiUrl = process.env.TEAMFLOW_API_URL || "http://localhost:4002";
  const apiKey = process.env.TEAMFLOW_API_KEY;
  const orgId = process.env.TEAMFLOW_ORG_ID;

  const missing: string[] = [];
  if (!apiKey) missing.push("TEAMFLOW_API_KEY");
  if (!orgId) missing.push("TEAMFLOW_ORG_ID");

  if (missing.length > 0) {
    console.error(
      `[TeamFlow MCP Error] Missing required environment variable(s): ${missing.join(", ")}.\n` +
      `Define them in your environment or via the "environment" block in opencode.json.`
    );
    process.exit(1);
  }

  return {
    apiUrl: apiUrl.replace(/\/+$/, ""),
    apiKey: apiKey!,
    orgId: orgId!,
  };
}

export interface ProjectSummary {
  id: string;
  name: string;
  key: string;
  teamId: string | null;
  createdAt: string;
}

export class TeamFlowClient {
  private config: ClientConfig;

  constructor(config: ClientConfig) {
    this.config = config;
  }

  get orgId(): string {
    return this.config.orgId;
  }

  async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.config.apiUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const headers = {
      "X-TeamFlow-Key": this.config.apiKey,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    let response: Response;
    try {
      response = await fetch(url, { ...options, headers });
    } catch (err) {
      throw new Error(
        `Network error connecting to TeamFlow backend at ${this.config.apiUrl}: ${(err as Error).message}`
      );
    }

    if (!response.ok) {
      let errorBody = "";
      try {
        const json = (await response.json()) as { error?: { message?: string } | string; message?: string };
        errorBody =
          typeof json.error === "object"
            ? json.error?.message || JSON.stringify(json.error)
            : json.error || json.message || response.statusText;
      } catch {
        errorBody = (await response.text()) || response.statusText;
      }
      throw new Error(`TeamFlow API returned ${response.status}: ${errorBody}`);
    }

    return (await response.json()) as T;
  }

  async listProjects(orgId?: string): Promise<ProjectSummary[]> {
    const targetOrgId = orgId || this.config.orgId;
    const data = await this.request<{
      projects: Array<{
        id: string;
        tenantId: string;
        teamId: string | null;
        name: string;
        key: string;
        createdAt: string;
        deletedAt: string | null;
      }>;
    }>(`/v1/orgs/${targetOrgId}/projects`);

    return data.projects.map((p) => ({
      id: p.id,
      name: p.name,
      key: p.key,
      teamId: p.teamId,
      createdAt: p.createdAt,
    }));
  }
}
