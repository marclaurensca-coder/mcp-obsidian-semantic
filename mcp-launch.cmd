@echo off
set MCP_TIMEOUT=120000
set EXCLUDE_DIRS=Conversations,docs,Templates,.stversions,Daily,InvestApp,Strategy_Perso,_qa_png,_transfer,.claude
node "C:\Users\m.laurens\Projects\mcp-obsidian-semantic\dist\server.js" "C:\Users\m.laurens\Obsidian"
