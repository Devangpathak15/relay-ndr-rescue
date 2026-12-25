import {cpSync, mkdirSync,readFileSync,writeFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8").replaceAll("\r","");
const write=(p,s)=>writeFileSync("web-dist/"+p,s);
cpSync("public","web-dist",{recursive:true});
mkdirSync("web-dist/demo",{recursive:true});
write("index.html",read("public/index.html").replace("<body>",'<body data-hosted="true">'));
for(const file of ["copy.js","understand.js","browser-call.js","practice.js"])
  write("demo/"+file,read(file));
write("demo/voice.js",read("voice.js").split("export function eligible")[0]);
write("demo/intent.js",read("hosted-intent.js"));
const source=read("agent.js");
const browser=source.slice(0,source.indexOf("import { readFileSync"))+
  "const policies="+JSON.stringify(JSON.parse(read("brands.json")))+";\n"+
  source.slice(source.indexOf("export const dateIST"));
if(browser.includes("node:")||!browser.includes("function message"))throw Error("Review browser agent imports");
write("demo/agent.js",browser);
