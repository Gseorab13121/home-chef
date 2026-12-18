import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const client=new Client({name:"homechef-qa",version:"2"})
const url="https://learn.microsoft.com/api/mcp"
await client.connect(new StreamableHTTPClientTransport(new URL(url)))
const args={name:"microsoft_docs_search",arguments:{query:"WebView2 localStorage persists browser sessions local storage"}}
console.log(url,JSON.stringify(args))
console.log((await client.callTool(args)).content[0].text.slice(0,900))
await client.close()
