// Operator-only remote academic upgrade. No .env loading, migrations, or setup.
const {readConfig}=require('../demo/config');
const {update}=require('./updateDemoAcademics');
async function main() {
  const args=process.argv.slice(2);
  if(args.some(a=>!['--apply','--rollback'].includes(a))||args.includes('--rollback')&&!args.includes('--apply'))throw Error('Invalid operation.');
  const apply=args.includes('--apply');
  const config=readConfig({DEMO_DATABASE_URL:process.env.DEMO_DATABASE_URL});
  if(apply&&process.env.DEMO_DATABASE_WRITE_APPROVED!=='mypaws_redo_demo')throw Error('Explicit demo write approval is required.');
  process.env.RUST_LOG='info';
  const {PrismaClient}=require('@prisma/client');
  const prisma=new PrismaClient({datasources:{db:{url:config.url}}});
  try {
    const result=await update(prisma,{apply,rollback:args.includes('--rollback')});
    console.log(JSON.stringify(result));
  }catch(error){if(error.verifiedRollback)console.log('Upgrade rehearsal rolled back; no changes retained.');else throw error;}
  finally{await prisma.$disconnect();}
}
if(require.main===module)main().catch(()=>{console.error('Academic upgrade refused or failed; no credential details logged. Check target, known synthetic graph, and account count.');process.exitCode=1;});
