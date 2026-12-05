/** Stable group keys keep cover assignments correct when categories are reordered. */
const volumes: Record<string,string> = {
  heart:'01', artery:'02', vein:'03', nerve:'04', muscle:'05', bone:'06',
  resp:'07', digest:'08', uro:'09', sense:'10', vessel:'11', region:'12', other:'13',
};
export function anatomyCover(key:string):string|undefined {
  return volumes[key] ? `/daewanggorae/anatomy-covers/${volumes[key]}.svg` : undefined;
}
