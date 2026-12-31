// Prepare a separate opt-in Expo test app. Never write to the supplied source.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [source,dest]=process.argv.slice(2);
if(!source||!dest)throw Error('Usage: node prepare.cjs <Deulso app source> <new test directory>');
const original=fs.realpathSync(source),target=path.resolve(dest);
if(fs.existsSync(target)||target===original||target.startsWith(original+path.sep))throw Error('Use a new directory outside the original');
const read=(p)=>fs.readFileSync(p,'utf8');
const feature='src/features/simulation',file='SimulationScreen.tsx',relative=path.join(feature,file);
const code=read(path.join(original,relative));
const marker='export function SimulationScreen(';
if(!code.includes(marker)||!code.includes('export default SimulationScreen;')||!code.includes('SimulationScreenProps'))throw Error('Unsupported simulation entry');
const contract=read(path.resolve(__dirname,'../../public/modular-robot/field/link.js'));
if(!contract.includes('export function mobile('))throw Error('Missing simulator client');
const pkg=require(path.join(original,'package.json'));
if(pkg.name!=='deulso'||!pkg.dependencies['expo-camera'])throw Error('Unsupported Expo project');
fs.mkdirSync(target,{recursive:true});
for(const name of ['App.tsx','index.js','package.json','package-lock.json','tsconfig.json','app.json','app.config.js','eas.json','assets','src','tests','ios/app']){
  fs.cpSync(path.join(original,name),path.join(target,name),{recursive:true,filter:f=>!fs.lstatSync(f).isSymbolicLink()});
}
const dir=path.join(target,feature);
fs.copyFileSync(path.join(__dirname,'PairScreen.tsx.txt'),path.join(dir,'PairScreen.tsx'));
fs.writeFileSync(path.join(dir,'trialLink.js'),"import {fetch} from 'expo/fetch';\n"+contract);
fs.writeFileSync(path.join(dir,'trialLink.d.ts'),`
export type Order={confirmed:boolean;control:string;unit:string;trip:string;robot?:string;count:number;kg?:number};
export type Peer={read():Promise<Order>;control(action:'pause'|'resume'|'stop'):Promise<Order>;close():void};
export function mobile(value:string):Peer;
`);
// The ordinary player keeps its original locked-down frame. Pairing takes
// place entirely in the native camera screen, outside its WebView.
const entry=code.replace(marker,'function OriginalSimulationScreen(').replace('export default SimulationScreen;',`
import {PairScreen} from './PairScreen';
import {hardwareTestBuild} from '../../api/moveWorkflow';
export function SimulationScreen(props:SimulationScreenProps){
  const [open,switchTo]=useState(false);
  if(hardwareTestBuild()||process.env.EXPO_PUBLIC_DEULSO_PAIR_SIM!=='1')return <OriginalSimulationScreen {...props}/>;
  if(open)return <PairScreen leave={()=>switchTo(false)}/>;
  return <View style={{flex:1,minHeight:0}}>
    <Pressable accessibilityRole="button" onPress={()=>switchTo(true)}
      style={{minHeight:52,paddingLeft:18,paddingRight:56,justifyContent:'center',backgroundColor:'#F3F6F4'}}>
      <Text style={{fontSize:15,color:'#086B58',fontWeight:'600'}}>운반 시험 연결</Text>
    </Pressable>
    <OriginalSimulationScreen {...props}/>
  </View>;
}
export default SimulationScreen;`);
fs.writeFileSync(path.join(dir,file),entry);
console.log('Pairing test copy ready. Use EXPO_PUBLIC_DEULSO_PAIR_SIM=1. No app was installed.');
