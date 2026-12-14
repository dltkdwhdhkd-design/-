// The order follows TRAITS in battle.js. Keep the larger shapes readable at 16px.
const traits = ['book','math','language','science','history','music','engineering','beat','sport','scroll','translate','social','savings','spectrum','cube','interpret','gallery','debate','concert']
const ring = (x,y,r) => 'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+(r*2)+' 0a'+r+' '+r+' 0 1 0 '+(-r*2)+' 0Z'
const paths = {
  spectrum:'M3 17 12 3l9 14H3Zm-1-7 8 3 4-3 8-3m-8 6 8-1m-8 3 8 5',
  cube:'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12l9-5M3 7l9 5',
  interpret:'M2 5h16m-4-3 4 3-4 3M22 19H6l4 3m-4-3 4-3M2 15l3-7 3 7m-5-2h4m5-3h9m-5-2v2m-2 0q1 4 6 6m-1-6q-1 4-6 6',
  gallery:'M2 3h20v18H2ZM5 6h14v12H5Zm0 10 4-5 3 3 2-2 5 5'+ring(15,9,1),
  debate:'M2 4h14v10H8l-4 4v-4H2ZM18 9h4v9h-2v3l-4-3h-6M6 8h6m-6 3h3',
  concert:'M9 17V5l11-2v12M9 9l11-2M2 6h4M4 4v4'+ring(6,17.5,3)+ring(17,15.5,3),

  play:'M6 4.8q0-1.8 1.6-.9L20 11q1.5 1 0 2L7.6 20.1Q6 21 6 19.2Z',
  people:ring(9,7.5,3.8)+'M2 20v-1c0-6.6 14-6.6 14 0v1M16 4a3.7 3.7 0 0 1 0 7.2M18 14q4 1 4 5v1',
  join:'M11 4h8q2 0 2 2v12q0 2-2 2h-8M2 12h13m-5-5 5 5-5 5',
  book:'M12 6Q8 3 2 4.7v14Q8 17 12 20q4-3 10-1.3v-14Q16 3 12 6v14M5.4 9q1.7-.4 3.3.3m6.6 0q1.6-.7 3.3-.3',
  help:ring(12,12,9.6)+'M9.2 9a2.9 2.9 0 1 1 4.5 2.4q-1.7 1-1.7 2.3M12 17h.01',
  audio:'M3 9h4l5-5v16l-5-5H3ZM15.6 8.5a5 5 0 0 1 0 7M18.5 5.5a9.2 9.2 0 0 1 0 13',
  muted:'M2 9h4l5-5v16l-5-5H2ZM16 9l6 6m0-6-6 6',
  full:'M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5m0 6v5q0 1-1 1h-5m-6 0H4q-1 0-1-1v-5',
  menu:'M3 6h18M3 12h18M3 18h18',
  close:'M5 5l14 14M5 19 19 5',
  back:'M21 12H3m7-7-7 7 7 7',
  trophy:'M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v3m-5 3h10l-2-3H9Z',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3',
  unlock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7.5 10V7a4.5 4.5 0 0 1 8.7-1.5M12 14v3',
  roll:'M3 10a9 9 0 0 1 15-4l2.6 2.6M21 4v5h-5M21 14a9 9 0 0 1-15 4l-2.6-2.6M3 20v-5h5',
  xp:'M4 12 12 4l8 8M4 20l8-8 8 8',
  coin:ring(12,12,9.6)+ring(12,12,6.6)+'M12 9l2.1 3-2.1 3-2.1-3Z',
  star:'M12 2l3.1 6.4 7 .9-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-.9Z',
  heart:'M12 21C9 18.5 2 13.4 2 8.6 2 3.4 8.4 1.3 12 6.2 15.6 1.3 22 3.4 22 8.6 22 13.4 15 18.5 12 21Z',
  copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 1',
  exit:'M12 4H5q-2 0-2 2v12q0 2 2 2h7m-3-8h13m-5-5 5 5-5 5',
  gear:ring(12,12,3.4)+'M10 2h4l.8 2.7 2 .9 2.5-1.2 2 3.5-2 2.1v4l2 2.1-2 3.5-2.5-1.2-2 .9L14 22h-4l-.8-2.7-2-.9-2.5 1.2-2-3.5 2-2.1v-4l-2-2.1 2-3.5 2.5 1.2 2-.9Z',
  check:'M3 12.5 9 18 21 5.5',
  timer:ring(12,14,8)+'M9 2h6M12 2v4m6 2 2-2m-8 8 3-4',
  team:'M12 2l8.5 4v6c0 5-4.6 8-8.5 10-3.9-2-8.5-5-8.5-10V6ZM8 15q4-4 8 0'+ring(12,9.5,2.1),
  pause:'M6 4h4v16H6ZM14 4h4v16h-4Z',
  sword:'M7.5 13.5 17 4l4-1-1 5-9 9M5 11l8 8m-4-4-6 6m-1-3 4 4',
  shield:'M12 2q4 3 9 3.6V11q0 6-9 11-9-5-9-11V5.6Q8 5 12 2ZM12 6v11',
  wand:'M3 18.5 15.5 6 18 8.5 5.5 21ZM12.5 9l2.5 2.5M6 2v6M3 5h6m9-3v2m-1-1h2m0 10v6m-3-3h6',
  lightning:'M14 2 4 14h7l-1 8 10-13h-7Z',
  science:'M8 3h8M10 3v6L3.8 19Q3 21 5 21h14q2 0 1.2-2L14 9V3M7.4 13.5q2-1 4.5.2t4.6-.3M10 17h.01M14 18h.01',
  math:'M3 7h7M6.5 3.5v7M14 7h7M4 15l5 5m0-5-5 5m10-4h7m-7 4h7',
  music:'M9 17V6l12-3v11M9 10l12-3M9 17a3.6 2.6 0 1 0-7 1.2A3.6 2.6 0 0 0 9 17ZM21 14a3.6 2.6 0 1 0-7 1.2A3.6 2.6 0 0 0 21 14Z',
  social:ring(12,12,9.7)+'M2.5 12h19M12 2.3c-5 4-5 15.4 0 19.4 5-4 5-15.4 0-19.4ZM5.3 5.5q6.7 3 13.4 0M5.3 18.5q6.7-3 13.4 0',
  sport:ring(14.5,12.5,7.5)+'M9.5 7q5 5 11.4 8M7.7 15.5Q15 12 18 6M2 7h4m-5 4h3m-2 4h2',
  language:'M4 4h16q2 0 2 2v10q0 2-2 2h-9l-5 4v-4H4q-2 0-2-2V6q0-2 2-2ZM9 15l3-8 3 8m-5-2h4',
  history:'M2 8l10-5 10 5ZM5 11v6m5-6v6m4-6v6m5-6v6M4 18h16M2 21h20',
  chef:'M5.5 13a4.5 4.5 0 0 1 2-8 5 5 0 0 1 9 0 4.5 4.5 0 0 1 2 8v8h-13ZM6 17h12M10 14l-1-4m5 4 1-4',
  cards:'M7 18l-4 1L1 6l9-2 .6 3M9 7l11-3 3 14-11 3ZM16 9l2.3 2.5-1.3 3.6-2.3-2.5Z',
  link:'M9 15l6-6M8 9 5 12a5 5 0 1 0 7 7l3-3M16 15l3-3a5 5 0 1 0-7-7L9 8',
  crown:'M2 6l5 4 5-7 5 7 5-4-2 11H4ZM5 21h14',
  medal:ring(12,15,6.5)+'M8 10 3 2h6l3 6 3-6h6l-5 8M12 12.5l1.7 2.5-1.7 2.5-1.7-2.5Z',
  aim:ring(12,12,7.6)+ring(12,12,2.5)+'M12 2v4m0 12v4M2 12h4m12 0h4',
  eye:'M2 12q10-15 20 0-10 15-20 0Z'+ring(12,12,3.1),
  engineering:'M4 17a11 11 0 0 0 16 0M5 21l7-15 7 15M12 5V2'+ring(12,6,2),
  beat:'M2 13h4l3-7 4 13 3-9 2 3h4',
  scroll:'M6 3h13q3 0 3 5h-4m0-2v12q0 3-3 3H5q-3 0-3-5h10q0 5 3 5M5 16V6q0-3 3-3M9 8h5m-5 4h4',
  translate:'M2 6h12M8 3v3m4 0q-2 8-9 11m2-8q1 4 5 6m2 6 5-12 5 12m-8-4h6',
  savings:'M2 14h5l4 2h4a2 2 0 0 1 0 4H9m8-3 3-2q3-1 2 2l-5 5H7l-5-3'+ring(13,7,4.6)+'M13 5v4'
}
const filled = new Set(['play','pause','heart','star','lightning'])
export function icon(key){
  const name=Object.hasOwn(traits,key) ? traits[key] : key
  if(!Object.hasOwn(paths,name))return ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="${filled.has(name)?'currentColor':'none'}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85"><path d="${paths[name]}"/></svg>`
}
