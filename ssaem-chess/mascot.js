// Seat markers share the same palette in the ring and in the turn order.
export const colors = ['#ffce45','#55dfc3','#be9eff','#ff9856','#ff9dbd','#70bbff','#b5e85e','#f3f2e6',
  '#b0b8ee','#f6b687','#74e8fb','#ffab32','#f9e4ab','#ff7e89','#88c7b6','#f4ce78'];
const highlights = ['#fff9b2','#c4fff1','#eee1ff','#ffe4a2','#ffe1f1','#d4efff','#ebffaf','#ffffff',
  '#eff2ff','#ffe3ab','#c2fffb','#ffea83','#fffef1','#ffe0e6','#c8ffe6','#ffed9c'];
const shadows = ['#ed8730','#18878b','#7353bb','#c24c3a','#d3598f','#4268c5','#558f45','#95bacc',
  '#7974aa','#b46558','#2a91c8','#ec632d','#cb9158','#df3c72','#45838f','#dd942e'];
const ink='#182b43', ivory='#fff9e5', gold='#ffd056', navy='#304869';
let uid=0;
const p=(d,fill,stroke='none',w=3)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const dot=(x,y,r,fill,ry=r,stroke='none',w=3)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+ry+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const both=s=>s+'<g transform="translate(100 0) scale(-1 1)">'+s+'</g>';
const eye=(x=35,y=50,r=6)=>dot(x,y,r,ink,r+1)+dot(x-1.4,y-2,2.1,'white');
const cheeks=(x=27,y=60)=>both(dot(x,y,5.8,'#ff827e',3.1));
const beak=p('M42 56Q50 49 58 56Q52 68 48 64Z','#ff993b','#793d2f',2.5);
const bow=both(p('M50 81Q29 61 35 86Q39 91 50 81Z','#ff6977',ink,2.5))+dot(50,80,5,gold,5,ink,2);
const book=both(p('M50 79Q42 72 29 72L31 87L50 92Z',ivory,ink,2.2)+p('M50 82L28 76L30 89L50 94Z','#3b83d5',ink,2.2))+p('M50 82V94','none',gold,3);
const whiskers=both(p('M22 59L7 56M22 64L8 68','none',ink,3.3));
const tie=p('M40 74H60L55 79L58 87L50 94L42 87L45 79Z','#fc796a',ink,2.6);
const paws=fill=>both(dot(32,91,10,fill,5.6,ink,3.2));
const round='M50 18C77 18 90 37 90 58S74 88 50 88S10 79 10 58S23 18 50 18Z';

function animal(id,fill){
  const shape=(path=round)=>p(path,fill,ink,3.5);
  const belly=dot(50,74,21,ivory,13);
  switch(id){
    case 0: // Chick with a silk bow
      return paws('#ff963d')+shape()+both(p('M17 58Q4 52 4 68Q5 77 19 73',fill,ink,3))+
        belly+both(eye(33,49,6.7))+cheeks(24)+beak+bow;
    case 1: // Owl with a reading primer
      return paws(gold)+shape('M50 26L83 12L82 34Q101 53 89 73L79 72Q69 91 50 91Q31 91 21 72L11 73Q-1 53 18 34L17 12Z')+
        both(dot(33,50,19,ivory,20,ink,2.7)+eye(34,49,9))+
        p('M43 58L50 53L57 58L50 68Z',gold,ink,2.2)+book;
    case 2: // Tabby with a little brass bell
      return paws('#eee1ff')+shape('M50 24L67 26L88 9Q93 24 87 41C104 87 66 89 50 89S-4 87 13 41Q7 24 12 9L33 26Z')+
        both(p('M17 19L27 29L17 34Z','#ffadbc')+p('M23 37L29 40M16 44L22 46','none',shadows[id],4))+
        dot(50,65,19,ivory,10)+both(eye(34,51))+cheeks(27,61)+whiskers+
        p('M41 61Q45 67 50 60Q55 67 59 61','none',ink,3.4)+
        p('M30 79Q50 86 70 79','none','#c74477',5)+dot(50,85,8,gold,8,ink,2.6)+dot(50,87,2.6,ink);
    case 3: // Fox with an ink-blue neckerchief
      return paws(navy)+both(p('M30 72Q2 54 4 89Q19 96 32 88Z',fill,ink,3)+p('M6 85L15 82L13 90L6 88Z',ivory))+
        shape('M50 23L65 25L85 5Q94 29 84 43L96 63L84 64L88 71L50 89L12 71L16 64L4 63L16 43Q6 29 15 5L35 25Z')+
        both(p('M18 15L28 26L20 35Z',navy)+p('M15 56Q32 50 50 63V86L20 70L24 64L11 62Z',ivory)+eye(33,47,5.7))+
        cheeks(28,61)+dot(50,62,7.6,ink,5.3)+p('M24 74L50 79L76 74L51 95Z',navy,ink,3)+dot(51,84,3.5,gold);
    case 4: // Long-eared rabbit in a school tie
      return paws('#fff6ef')+both(p('M24 42C-13 0 23 -16 36 33Z',fill,ink,3.4)+p('M23 31Q9 9 17 9Q21 8 30 31Z','#d35288'))+
        shape('M50 21Q83 19 88 51C104 77 76 90 50 90S-4 77 12 51Q17 19 50 21Z')+
        dot(50,65,21,ivory,12)+both(eye(34,50,6.1))+cheeks(24,62)+dot(50,59,4.4,'#a63b68',3.1)+
        p('M44 63Q50 70 56 63','none',ink,2.6)+tie;
    case 5: // Penguin with a warm striped scarf
      return paws('#ff9e3d')+shape('M50 17Q84 17 85 51C104 75 94 87 80 74Q73 92 50 92Q27 92 20 74C6 87 -4 75 15 51Q16 17 50 17Z')+
        p('M50 42C30 22 15 45 21 64Q29 89 50 89Q71 89 79 64C85 45 70 22 50 42Z',ivory)+
        both(eye(35,53,5.5))+cheeks(29,62)+beak+
        p('M22 67Q50 76 78 67L78 78L69 80L74 91L62 95L56 81Q40 83 22 78Z','#e94d48',ink,2.6)+
        p('M38 73V79M51 74V79M62 86L69 84','none',gold,4);
    case 6: // Pond frog with round goggles
      return paws('#b8ec67')+shape('M50 27Q89 23 94 55C99 87 69 88 50 88S1 87 6 55Q11 23 50 27Z')+
        belly+both(dot(29,41,18,fill,19,ink,3)+dot(29,42,12.6,ivory,12.6,navy,3)+eye(30,42,7))+
        p('M41 42Q50 35 59 42','none',navy,3)+cheeks(19,62)+p('M30 64Q50 78 70 64','none',ink,4)+bow;
    case 7: // Panda with a school journal
      return paws(ink)+both(dot(20,29,16,navy,16,ink,3.5)+dot(20,29,8,'#c2d9e5'))+shape()+
        both(dot(31,51,12,navy,14)+eye(33,51,6))+cheeks(26,64)+dot(50,56,5.4,ink,3.9)+
        p('M44 62Q50 68 56 62','none',ink,2.8)+book;
    case 8: // Koala in a bow tie
      return paws(fill)+both(dot(22,41,20,fill,22,ink,3.5)+dot(21,42,14,'#ffd9c1',15))+
        shape('M50 18Q79 17 83 56Q85 87 50 89Q15 87 17 56Q21 17 50 18Z')+
        dot(50,65,21,ivory,14)+both(eye(32,49,5.4))+cheeks(26,59)+
        dot(50,56,9.5,ink,13)+dot(48,50,3,navy,4)+bow;
    case 9: // Squirrel with a striped tail and acorn
      return paws(shadows[id])+p('M54 79Q95 91 89 48C115 8 61 1 64 34Q44 75 54 79Z',fill,ink,3.2)+
        p('M68 32Q95 16 94 39M75 49L89 53','none',shadows[id],6)+
        '<g transform="translate(0 7) scale(.88 .9)">'+
        both(dot(26,26,12,shadows[id],16,ink,3))+shape()+
        both(dot(29,65,20,ivory,13)+eye(33,50,6))+cheeks(24,61)+dot(50,57,5,ink,4)+
        p('M47 61H53V70H47Z','white',ink,2)+
        p('M37 80H63Q62 94 50 99Q38 94 37 80Z','#f49f44',ink,3)+
        dot(50,80,15,'#885232',6,ink,2.6)+'</g>';
    case 10: // Elephant with a curled trunk
      return paws(fill)+both(dot(19,55,17,fill,29,ink,3.5)+dot(19,55,11,'#ffc7bc',21))+
        shape('M50 18C87 17 92 79 64 88H36C8 79 13 17 50 18Z')+
        both(eye(34,48,6))+cheeks(28,59)+
        both(p('M40 60Q29 71 24 66Q23 82 43 76Z',ivory,ink,2.6))+
        p('M40 59Q32 98 62 90Q78 87 70 72L60 76Q62 82 57 80L58 59',fill,ink,3)+
        p('M42 65H50M42 72H49','none',shadows[id],2.6);
    case 11: // Tiger cub with ink-black stripes
      return paws(fill)+both(dot(21,33,15,fill,16,ink,3.5)+dot(21,32,9,'#bf6146'))+shape()+
        both(p('M13 43L30 47L14 51ZM12 58L27 58L13 65ZM34 23L43 37L40 20Z',navy)+eye(35,49))+
        dot(50,65,24,ivory,12)+cheeks(28,61)+p('M42 57Q50 52 58 57L50 64Z',ink)+
        p('M41 64Q45 71 50 64Q55 71 59 64','none',ink,3)+tie;
    case 12: // Woolly lamb with a reading book
      return paws(navy)+both(p('M33 37Q0 22 4 48Q6 66 30 55Z','#ba8258',ink,3))+
        shape('M50 24Q68 4 78 32Q96 34 88 53Q102 72 80 76Q76 99 51 88Q23 100 21 77Q-3 72 12 53Q4 34 24 31Q31 7 50 24Z')+
        dot(50,57,30,'#b77956',23,ink,2.6)+both(eye(35,55,5.2))+
        p('M22 46Q24 25 51 23Q77 24 78 45Q67 54 59 42Q49 52 41 42Q29 55 22 46Z',ivory,ink,2.8)+
        cheeks(31,65)+dot(50,64,5,ink,3)+book;
    case 13: // Axolotl with coral frills
      return paws(fill)+both(p('M30 41Q16 9 7 19Q0 27 19 41Q1 35 2 47Q3 55 18 53Q0 61 6 69Q16 80 33 56Z',shadows[id],ink,3))+
        shape('M50 20Q84 19 84 57Q87 88 50 89Q13 88 16 57Q16 19 50 20Z')+
        belly+both(eye(31,50,6))+cheeks(27,59)+p('M41 57Q50 68 59 57','none',ink,3.3)+bow;
    case 14: // Raccoon with a dark eye mask
      return paws(navy)+both(p('M16 44Q3 20 18 14Q27 10 38 28Z',navy,ink,3.2))+
        shape('M50 18Q78 15 95 62Q91 84 50 91Q9 84 5 62Q22 15 50 18Z')+
        both(p('M46 59Q42 19 10 54Q16 78 46 59Z',navy)+eye(33,50,7))+
        dot(50,66,19,ivory,10)+cheeks(25,64)+dot(50,61,7,ink,4.6)+tie;
    case 15: // Lion with a scalloped mane
      return paws(fill)+p('M50 20Q74 2 82 28Q103 31 93 53Q104 72 83 78Q77 100 51 88Q28 100 18 79Q-4 72 7 53Q-3 31 18 28Q26 3 50 20Z','#c85f26',ink,3.2)+
        both(dot(27,35,10,fill,11,ink,3))+dot(50,55,33,fill,32,ink,3)+
        both(eye(34,50,6)+dot(42,66,12,ivory,10))+cheeks(27,61)+p('M42 58Q50 53 58 58Q56 65 50 65Q44 65 42 58Z',ink)+
        p('M43 68Q47 72 50 65Q53 72 57 68','none',ink,2.8)+book;
  }
}

function cap(id){
  const y=id===6?0:id===4?5:2, angle=[-8,0,8,-6,3,7,-1,-8,5,-7,6,0,-2,5,-3,7][id];
  const fit=id===6?'translate(13 0) scale(.74 .68) ':'';
  return '<g transform="'+fit+'translate(0 '+y+') rotate('+angle+' 50 22)">'+
    p('M31 18L29 31Q50 25 71 31L69 18Z',ink,ink)+
    p('M18 16L50 5L82 16L50 27Z',navy,ink,3.6)+
    p('M18 16L50 5L82 16L50 27Z','none','#ffe19b',2.4)+
    p('M50 15L74 20L77 33','none',gold,2.8)+dot(50,15,4,gold,2.8)+
    p('M77 30L82 39L73 41Z',gold,'#a46323',1.4)+'</g>';
}

// Every instance gets a local paint server, even when the same seat appears twice.
export function mascot(seat){
  const id=Number.isInteger(seat)&&seat>=0&&seat<colors.length?seat:0;
  const ref='mascot-color-'+(++uid);
  return '<svg class="mascot" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">'+
    '<defs><radialGradient id="'+ref+'" cx=".4" cy=".27" r=".79">'+
    '<stop stop-color="'+highlights[id]+'"/><stop offset=".52" stop-color="'+colors[id]+'"/><stop offset="1" stop-color="'+shadows[id]+'"/></radialGradient></defs>'+
    animal(id,'url(#'+ref+')')+cap(id)+'</svg>';
}
