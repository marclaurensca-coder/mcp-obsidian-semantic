import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { FrontmatterHandler } from "./frontmatter.js";
import { PathFilter } from "./pathfilter.js";
export interface ExtraTool {
    descriptor: {
        name: string;
        description: string;
        inputSchema: unknown;
    };
    handler: (args: any) => Promise<{
        content: {
            type: "text";
            text: string;
        }[];
        isError?: boolean;
    }>;
}
export interface CreateServerOptions {
    name?: string;
    version?: string;
    pathFilter?: PathFilter;
    frontmatterHandler?: FrontmatterHandler;
    extraTools?: ExtraTool[];
}
export declare function createServer(vaultPath: string, options?: CreateServerOptions): Server;
//# sourceMappingURL=createServer.d.ts.map