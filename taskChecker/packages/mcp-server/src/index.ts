import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig, TeamFlowClient } from "./client.js";

const config = loadConfig();
const client = new TeamFlowClient(config);

const server = new McpServer({
  name: "teamflow-mcp",
  version: "0.1.0",
});

server.tool(
  "ping",
  "Check server connectivity and echo an optional message.",
  {
    message: z.string().optional().describe("Optional message to echo back"),
  },
  async ({ message }) => {
    return {
      content: [
        {
          type: "text",
          text: `pong: ${message ?? "ok"}`,
        },
      ],
    };
  }
);

server.tool(
  "list_projects",
  "List all active projects in the current TeamFlow organization.",
  {
    orgId: z
      .string()
      .uuid()
      .optional()
      .describe("Optional organization UUID. Defaults to configured workspace orgId."),
  },
  async ({ orgId }) => {
    try {
      const projects = await client.listProjects(orgId);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(projects, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to list projects: ${(err as Error).message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("TeamFlow MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error running MCP server:", err);
  process.exit(1);
});
