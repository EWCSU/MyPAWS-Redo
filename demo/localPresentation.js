// Local launcher only: allowlist mail/presentation settings, never the solo URL.
const fs=require('node:fs');
const path=require('node:path');
const dotenv=require('dotenv');
function localPresentation(root) {
  const read=name=>fs.existsSync(path.join(root,name))?dotenv.parse(fs.readFileSync(path.join(root,name))):{};
  const ordinary=read('.env'),privateSettings=read('.env.presentation.local');
  const keys=['EMAIL_USER','EMAIL_PASS','DEMO_PRESENTATION_EMAIL','DEMO_PRESENTATION_ENABLED','DEMO_PRESENTATION_USE_SENDER','DEMO_PRESENTATION_ACCESS_KEY'];
  return Object.fromEntries(keys.map(key=>[key,process.env[key]??privateSettings[key]??ordinary[key]??(key==='DEMO_PRESENTATION_ENABLED'?'false':'')]));
}
module.exports={localPresentation};
