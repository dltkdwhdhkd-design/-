// 쌤토체스 · 모든 시간은 내부에서 60틱/초. 리플레이에만 초 단위를 쓴다.
// 이름은 화면 표시용이고 게임 상태에는 T01~T19 순서의 0 기반 번호만 사용한다.
const palette = {
  기술가정: ['#0E9A9A','#5FD6D2','#086363'], 체육: ['#E2641A','#FFA05C','#96400D'],
  음악: ['#D63F8C','#FF8CC4','#8C245A'], 수학: ['#2F74E0','#7FB2FF','#1C4A96'],
  사회: ['#C08400','#FFC94A','#7A5400'], 국어: ['#D9483F','#FF8A7A','#8E2A25'],
  영어: ['#7D52E6','#B79CFF','#4B2F99'], 역사: ['#9A5A22','#D9A05B','#5F3512'],
  과학: ['#16996A','#5FE0A8','#0C6145'], 일본어: ['#4C62D8','#93A4FF','#2D3C91'],
  미술: ['#069E9E','#62F2D7','#116060'],
};

// Three matching copies merge. Count that investment exactly once, even
// when a unit holds items or when this fight runs without a replay.
export const unitValue=unit=>unit?3**unit.star:0;

export const T = [
  // 이름, 과목, 역할, 칭호, 스킬, 효과, 능력치, 기본 공격·스킬 프레임, 별칭, 장비, 기본 공격 동작, 스킬 동작
  ['신주희','기술가정','지원','온기의 요리장','든든한 한 끼',d=>`체력 비율이 가장 낮은 아군의 체력을 ${d.base} 회복하고 4초간 공격 속도를 ${d.hastePct}% 높입니다.`,590,54,22,65,3,.68,18,9,40,16,
   '요리장','대형 국자','국자를 아래에서 위로 휘저어 금빛 수프 방울을 날립니다.','국자를 머리 위에서 한 바퀴 돌린 뒤 아군에게 내밉니다.'],
  ['장유진','체육','돌격','코트의 승부사','스매시',d=>`대상에게 ${d.base}의 피해를 주고 ${d.stunSeconds}초간 기절시킵니다.`,825,72,32,72,1,.75,16,7,36,20,
   '승부사','전투 라켓','한 발 내디디며 포핸드와 백핸드를 번갈아 칩니다.','호루라기를 불고 뛰어올라 라켓으로 스매시를 날립니다.'],
  ['김태규','음악','지원','전장의 지휘자','합창 지휘',d=>`5초간 아군 전체의 공격 속도를 ${d.base}% 높입니다.`,610,60,22,72,3,.7,18,8,40,14,
   '지휘자','지휘봉과 오선 리본','지휘봉을 내리그어 분홍빛 8분음표를 날립니다.','두 팔을 크게 벌려 올린 뒤 세 박자를 지휘합니다.'],
  ['황민지','수학','사격','거듭제곱의 사수','거듭제곱',d=>`화살 피해 ${d.base}. 한 줄로 선 적이 있으면 첫 적에게 80%, 그 뒤 한 명에게 40%의 피해를 줍니다. 쓸 때마다 피해가 1.5배로 커집니다.`,510,67,16,79,4,.75,16,8,32,16,
   '사수','삼각자 활','삼각자 활의 시위를 당겨 푸른빛 화살을 쏩니다.','삼각자 활을 세우고 시위를 끝까지 당겨 일직선으로 빛의 화살을 쏩니다.'],
  ['민정은','수학','사격','이등분의 설계자','이등분',d=>`체력이 가장 많이 남은 적에게 현재 체력의 ${d.hpPct}%와 기본 피해 ${d.base}을 더해 피해를 줍니다. 피해 증폭은 기본 피해에만 적용됩니다. ${d.silenceSeconds}초간 침묵시켜 준비 중인 스킬을 끊고 시전을 막습니다.`,510,63,18,90,3,.7,18,9,40,22,
   '설계자','대형 컴퍼스','컴퍼스로 반원을 그려 초승달 모양의 빛을 날립니다.','두 원의 교점을 잇는 빛의 선으로 적을 가릅니다.'],
  ['정선민','사회','탱커','세계의 수호자','모둠 활동',d=>`자신과 옆 칸의 아군에게 4초간 피해를 ${d.base} 막는 보호막을 씌웁니다.`,910,50,46,90,1,.6,18,9,36,14,
   '수호자','지구본 방패와 의사봉 망치','의사봉 망치를 내려친 뒤 방패 뒤로 거둡니다.','지구본 방패를 바닥에 내리꽂아 벌집 무늬 보호막을 펼칩니다.'],
  ['이진우','국어','돌격','붓끝의 검객','논설문',d=>`대상에게 ${d.base}의 피해를 주고 4초간 방어력을 ${d.breakPct}% 낮춥니다. 둘 사이 양옆의 적도 최대 2명까지 ${d.sweepPct}%의 피해를 받습니다.`,790,76,34,72,1,.72,16,7,36,18,
   '검객','먹물 붓 검','가로획, 세로획, 삐침을 차례로 한 획씩 긋습니다.','먹으로 원을 그린 뒤 굵은 세로획을 긋고 도장을 찍습니다.'],
  ['장예원','국어','지원','운율의 낭송가','시 낭송',d=>`아군 전체의 침묵과 공격 속도 감소를 해제하고 체력을 ${d.base} 회복합니다.`,570,54,21,85,3,.68,18,9,44,18,
   '낭송가','떠 있는 시집과 깃펜','시집 위에서 깃펜을 튕겨 빛나는 글자 조각을 날립니다.','두 손으로 시집을 받쳐 들면 책에서 빛이 나와 아군에게 뻗어 갑니다.'],
  ['배혜진','영어','사격','메아리의 화자','Speak Up!',d=>`음파가 적 3명에게 차례로 튕기며 각각 ${d.base}의 피해를 줍니다.`,500,64,15,84,4,.74,16,7,36,16,
   '화자','확성기 캐논','확성기에서 보랏빛 음파 고리 세 겹을 내보냅니다.','확성기에 모인 빛이 말풍선 모양의 음파로 터져 나옵니다.'],
  ['김혜진','영어','탱커','침묵의 감독관','Listening Test',d=>`옆 칸의 모든 적에게 ${d.base}의 피해를 주고 ${d.stunSeconds}초간 기절시킵니다.`,960,52,47,90,1,.62,18,9,36,16,
   '감독관','스피커 타워 방패','한 발 앞으로 나서며 스피커 방패로 적을 밀칩니다.','조용히 하라는 손짓 뒤 방패를 바닥에 내리꽂아 음파를 퍼뜨립니다.'],
  ['변하다','역사','돌격','시간의 발굴자','연표 쌓기',d=>`대상에게 ${d.base}의 피해를 줍니다. 쓸 때마다 전투 시작 공격력의 ${d.stackPct}%만큼 공격력이 오릅니다.`,510,70,15,58,1,.8,14,6,28,12,
   '발굴자','쌍 청동 단검','청동빛 궤적이 엇갈려 X자를 그립니다. 피해는 한 번만 줍니다.','앞으로 돌진한 뒤 두 단검을 교차해 들어 올리면 빛의 띠가 쌓입니다.'],
  ['안정효','과학','사격','반응의 연금술사','화학 반응',d=>`투척 지점과 옆 칸에 약품을 뿌립니다. 기본 피해 ${d.base}의 80%를 즉시 주고, 0.6초와 1.2초 뒤 범위 안의 적에게 각각 16%씩 줍니다.`,535,61,17,93,3,.72,18,9,40,18,
   '연금술사','둥근바닥 플라스크와 시험관 벨트','왼손으로 벨트에서 시험관 한 개를 뽑아 던집니다.','플라스크를 흔든 뒤 어깨 너머로 던지면 착지점에 약품이 남습니다.'],
  ['이상조','과학','돌격','전자석의 격투가','작용 반작용',d=>`주변 적에게 ${d.base}의 피해를 주고 4초간 보호막 ${d.shieldBase}을 얻습니다. 보호막이 처음 피해를 막으면 공격자에게 기본 피해의 40%로 한 번 반격합니다. 다음 기본 공격 4회의 피해가 ${d.chargePct}% 증가합니다.`,840,73,36,84,1,.82,16,7,32,12,
   '격투가','양손 전자석 건틀릿','양손을 번갈아 뻗으며 두 번째 공격마다 전기를 방출합니다.','두 건틀릿을 부딪쳐 충격파를 일으키고 한 팔을 앞으로 내밀어 반격을 준비합니다.'],
  ['야기우라','일본어','사격','카드의 명수','카루타 카드',d=>`남은 체력 비율이 가장 낮은 적 3명에게 각각 ${d.base}의 피해를 줍니다.`,505,59,18,87,4,.79,14,6,34,14,
   '카드명수','히라가나 카루타 카드','카드 한 장을 던지면 공중에 떠 있던 카드가 빈자리를 채웁니다.','머리 위로 떠오른 카드 세 장이 서로 다른 적을 향해 날아갑니다.'],
  ['남정삼','수학','탱커','입체도형의 건축가','정육면체 결계',d=>`자신과 체력 비율이 가장 낮은 다른 아군 한 명에게 4초간 피해를 ${d.base} 막는 보호막을 씌웁니다. 각자 4초 안에 기절·침묵·공격 속도 감소를 한 번 막습니다.`,930,52,45,88,1,.63,18,9,38,16,
   '건축가','정육각 방패','왼팔을 당겼다가 육각 방패로 적을 밀쳐 푸른 파문을 일으킵니다.','방패를 땅에 세우면 빛나는 모서리들이 이어지며 두 사람을 감쌉니다.'],
  ['황석중','수학','사격','곡선의 현자','포물선',d=>`가장 많은 적이 모인 곳으로 빛의 구슬을 날려 중심의 적과 그 옆 칸의 적에게 각각 ${d.base}의 피해를 줍니다.`,490,47,16,96,4,.74,20,10,44,19,
   '현자','각도기 지팡이','지팡이 끝의 각도기를 튕겨 푸른 빛살을 날립니다.','지팡이를 높이 들어 올리면 구슬이 금빛 포물선을 따라 날아가 적들 사이에서 터집니다.'],
  ['최희경','일본어','지원','종이학의 전령','종이학 편지',d=>`체력 비율이 가장 낮은 아군 두 명의 체력을 각각 ${d.base} 회복합니다. 자신이 아닌 아군에게는 마나도 ${d.giftMp} 줍니다. 외국어 5명이면 편지를 받은 아군이 3초간 받는 스킬 피해가 ${d.cranePct}% 줄어듭니다.`,610,59,19,72,3,.72,18,8,40,16,
   '전령','단어장과 종이학','떠 있는 단어장에서 낱말 쪽지를 꺼내 적에게 날립니다.','두 손을 펼치면 단어장에서 접혀 나온 종이학 두 마리가 아군에게 날아갑니다.'],
  ['조홍범','미술','사격','무지개 화가','무지개 덧칠',d=>`대상과 그 옆 칸의 적에게 각각 ${d.base}의 피해를 줍니다. 2초간 공격 속도를 ${d.slowPct}% 낮춥니다. 물감이 묻은 적은 4초간 아군의 기본 공격에 피해를 ${d.paintPct}% 더 받습니다.`,555,69,17,66,3,.78,16,7,36,15,
   '화가','넓적붓과 팔레트','팔레트에서 물감을 떠서 붓끝으로 색색의 방울을 튕깁니다.','넓적붓을 옆으로 크게 휘둘러 무지갯빛 물감을 부채꼴로 흩뿌립니다.'],
  ['강미정','영어','돌격','만점의 심사관','Perfect!',d=>`대상에게 ${d.base}의 피해를 주고 ${d.stunSeconds}초간 기절시킵니다. 적중 직전 대상의 마나가 절반 이상이면 피해가 ${d.burstPct}% 증가합니다.`,820,73,32,76,1,.76,16,7,36,17,
   '심사관','알파벳 스탬프','오른손의 스탬프로 짧게 찍으며 보라색 글자를 새깁니다.','가볍게 뛰어올라 스탬프를 내리찍으면 적의 발밑에 금빛 A+ 도장이 찍힙니다.'],
].map(([name,subject,role,title,skill,desc,hp,atk,armor,mana,range,speed,attackFrames,hitFrame,skillFrames,castFrame,
        alias,weapon,attackDesc,motionDesc],id)=>{
  const [color,light,dark]=palette[subject];
  const subjectLabel=id===13?'일본어 원어민':subject;
  return {id,name,subject,subjectLabel,role,title,skill,desc,alias,weapon,attackDesc,motionDesc,
    color,light,dark,hp,atk,armor,mana,range,speed,attackFrames,hitFrame,skillFrames,castFrame};
});

export const jointLesson=counts=>counts[0]>=2&&counts[1]>=2;
const wordProblem='국어 2명과 수학 2명 이상을 함께 출전시키면 이진우·황민지 공격력 +10%, 장예원 회복량·남정삼 보호막·민정은과 황석중의 스킬 피해 +15%. 이진우는 첫 논설문을 시전하면 4초간 최대 체력의 18%만큼 보호막을 얻습니다.';
const languageBonus={4:[4,7,10],5:[6,9,12]};
export const TRAITS = [
  ['국어과','전투 시작 시 아군 전체 마나 +24. '+wordProblem,[6,7]],
  ['수학과','수학 2명 / 4명 · 황민지는 평타 치명타 확률 +28 / 48%p, 민정은·황석중은 스킬 피해 +24 / 40%, 남정삼은 스킬 보호막 +24 / 40%. '+wordProblem,[3,4,14,15],[2,4]],
  ['외국어',`아군 전체 공격 속도는 2명 +8%, 3~4명 +16%, 5명 +28%. 외국어 선생님은 각자 1·2·3성 순으로 4명일 때 공격력과 스킬 피해·회복량 +${languageBonus[4].join('·')}%, 5명일 때 +${languageBonus[5].join('·')}%. 김혜진은 대신 방어력 +${languageBonus[4].join('·')} 또는 +${languageBonus[5].join('·')}. 외국어 5명일 때 최희경의 편지를 받은 아군은 3초간 받는 스킬 피해가 25·30·35% 감소합니다.`,[8,9,13,16,18],[2,3,4,5]],
  ['과학·기술','아군 전체의 스킬 피해·회복량·보호막 증가 · 2명 +15%, 3명 +30%',[11,12,0],[2,3]],
  ['사회·역사','아군 전체 최대 체력 +12%',[5,10]],
  ['예체능','적을 처치하면 생존 아군 전체가 각자 최대 체력의 일부를 회복합니다. 2명 4%, 3명 7% · 전투당 첫 3회까지',[1,2,17],[2,3]],
  ['이공계 특강','황민지·이상조는 공격력 +16%, 민정은·황석중·안정효는 스킬 피해 +20%, 남정삼은 스킬 보호막 +20%. 수학 4명과 과학 2명이 모이면 남정삼과 이상조는 시작 8초간 최대 체력의 18%만큼 보호막을 얻습니다.',[3,4,14,15,11,12]],
  ['박자와 분수','수학·음악 선생님의 스킬 마나 소모량 −25%',[3,4,14,15,2]],
  ['운동 역학','과학·체육 선생님의 공격 속도 +40%. 과학·기술 3명과 예체능 3명이 모이면 장유진과 이상조는 시작 8초간 최대 체력의 16%만큼 보호막을 얻습니다.',[11,12,1]],
  ['고전 읽기','이진우·변하다는 최대 체력 +20%, 방어력 +10. 장예원은 스킬 회복량 +20%',[6,7,10]],
  ['번역 수업','이진우·야기우라는 평타 치명타 확률 +25%p. 장예원·최희경은 스킬 회복량 +18%. 국어·수학·외국어가 각각 2명 이상이면 이진우와 남정삼은 시작 8초간 최대 체력의 30%만큼 보호막을 얻습니다.',[6,7,13,16]],
  ['세계 시민','김혜진·강미정·정선민은 전투 시작 시 8초간 최대 체력의 18%만큼 보호막을 얻습니다. 외국어 5명이 함께 발동하면 보호막은 12%입니다. 배혜진은 공격력과 스킬 피해가 각각 8% 증가합니다.',[8,9,18,5]],
  ['살림 경제','기술가정·사회 선생님을 함께 출전시키면 다음 라운드 수입 +1골드',[0,5]],
  ['색채와 빛','전투 시작 시 과학·미술 선생님의 마나 +32',[11,12,17]],
  ['입체 도형','수학·미술 선생님이 앞 두 줄에서 시작하면 방어력 +16. 뒤 두 줄에서 시작하면 황민지는 공격력 +12%, 민정은·황석중은 스킬 피해 +20%, 남정삼은 스킬 보호막 +20%, 조홍범은 공격력과 스킬 피해 각각 +8%',[3,4,14,15,17]],
  ['동시통역','영어·일본어 선생님은 기본 공격마다 마나를 6 더 얻습니다.',[8,9,18,13,16]],
  ['미술관 탐방','변하다와 조홍범의 공격 속도 +30%. 평타로 깎은 적 체력의 22%만큼 변하다는 자신을, 조홍범은 체력 비율이 가장 낮은 아군 한 명을 회복합니다.',[17,10]],
  ['토론 수업','국어·사회 선생님은 피해를 받고 체력이 55% 이하가 되면 5초간 최대 체력의 16%만큼 보호막을 얻습니다. 각자 전투당 1회',[6,7,5]],
  ['합동 공연','조홍범의 스킬 피해 +20%. 김태규의 합창 지휘가 올려 주는 공격 속도는 성급별로 40·45·50%에서 48·53·58%로 증가합니다.',[2,17]],
].map(([name,desc,ids,tiers=[2]],i)=>({name,desc,ids,tiers,need:tiers[0],max:tiers[tiers.length-1],
  subjects:[...new Set(ids.map(id=>T[id].subject))],fusion:i>=6}));

// 교과 조합은 다른 선생님 수, 융합 조합은 다른 과목 수를 센다.
// Precompute one mask per counted group. Bots evaluate many possible
// substitutions per shop so avoid creating dozens of Sets for every move.
const groups=TRAITS.map(t=>t.fusion
  ? t.subjects.map(subject=>t.ids.reduce((mask,id)=>T[id].subject===subject?mask|(1<<id):mask,0))
  : t.ids.map(id=>1<<id));
export function traits(board) {
  let roster=0;
  for(const u of board) if (u && T[u.id]) roster|=1<<u.id;
  return groups.map(masks=>{
    let count=0;
    for(const mask of masks)if(roster&mask)count++;
    return count;
  });
}

export const PERKS = [
  ['health','아침 체조','아군 전체의 최대 체력이 18% 증가합니다.'],
  ['armor','안전 교육','아군 전체의 방어력이 22 증가합니다.'],
  ['power','심화 수업','아군 전체의 공격력이 22% 증가합니다.'],
  ['haste','속독 훈련','아군 전체의 공격 속도가 20% 증가합니다.'],
  ['magic','교재 연구','스킬로 주는 피해와 회복량, 보호막이 25% 증가합니다.'],
  ['start','예습의 힘','아군 전체가 마나 32를 더 얻고 전투를 시작합니다.'],
  ['crit','집중 수업','아군 전체의 치명타 확률이 27%p 증가합니다. 치명타는 기본 공격 피해의 1.8배입니다.'],
  ['lifesteal','급식 시간','기본 공격으로 적의 체력을 깎은 만큼의 38%를 회복합니다.'],
  ['barrier','준비물 검사','아군 전체가 10초간 최대 체력의 21%만큼 보호막을 얻습니다.'],
  ['focus','오답 노트','기본 공격을 할 때마다 마나를 5 더 얻습니다.'],
  ['pierce','핵심 정리','기본 공격이 상대 방어력의 65%를 무시합니다.'],
  ['rescue','보충 수업','선생님마다 체력이 40% 아래로 떨어지면 최대 체력의 24%를 한 번 회복합니다.'],
].map(([id,name,desc])=>({id,name,desc}));

// 수업 장비는 고유 소품 및 팀 전체에 적용되는 연수와 별도로 장착한 선생님에게만 적용된다.
export const ITEMS = [
  ['lunch','영양 도시락','최대 체력 +18%','heart','#e97872',{hp:.18}],
  ['cover','두꺼운 책표지','방어력 +24','shield','#70a6ee',{armor:24}],
  ['marker','채점 펜','공격력 +18%','sword','#f28d5b',{atk:.18}],
  ['watch','스톱워치','공격 속도 +25%','timer','#45c8c3',{speed:.25}],
  ['note','예습 노트','전투 시작 시 마나 +24','book','#9b95ed',{start:24}],
  ['lens','정밀 돋보기','치명타 확률 +22%p','aim','#e78ec0',{crit:.22}],
  ['badge','반장 배지','전투 시작 시 10초간 최대 체력의 18%만큼 보호막','star','#efbf58',{barrier:.18}],
  ['flash','암기 카드','기본 공격마다 마나 +4','lightning','#88cb78',{focus:4}],
  ['ink','증폭 잉크','스킬 피해·회복량·보호막 +28%','science','#ae83f1',{magic:.28}],
  ['charm','융합 부적','공격력과 스킬 피해·회복량·보호막 +15%','wand','#eab268',{atk:.15,magic:.15}],
  ['ribbon','연계 리본','스킬을 쓴 뒤 기본 공격 2회 피해 +65%','link','#f881aa',{empower:.65}],
  ['quill','속기 깃펜','기본 공격마다 공격 속도 +6%, 최대 6회 중첩','beat','#66d8ee',{stack:.06}],
  ['flask','보온 물병','기본 공격으로 깎은 적 체력의 22%만큼 자신을 회복','flask','#47dcb1',{drain:.22}],
  ['ruler','제도용 자','기본 공격이 적 방어력의 45%를 무시','ruler','#f2b56b',{pierce:.45}],
  ['prism','분광 프리즘','체력이 60% 이상인 적에게 스킬 피해 +32%','spectrum','#bd94ff',{opener:.32}],
  ['mat','체육 매트','받는 스킬 피해 24% 감소','mat','#8bc4f6',{resist:.24}],
  ['kit','구급 상자','체력이 35% 이하로 떨어지면 5초간 최대 체력의 25%만큼 보호막 획득 (전투당 1회)','kit','#ff817b',{emergency:.25}],
  ['bell','시작 종','전투 시작 후 6초간 공격 속도 +40%','bell','#ffce52',{rush:.4}],
  ['memo','복습 수첩','스킬을 사용할 때마다 마나 12 회복','memo','#80abff',{refund:12}],
  ['flag','응원 깃발','전투 시작 시 옆 칸의 아군에게 이번 전투 동안 공격 속도 +14% (중첩 불가)','flag','#a3e47f',{cheer:.14}],
  ['sweep','회전 컴퍼스','근접 평타가 주 대상 옆의 적 최대 2명에게 공격력의 45%씩 피해를 줍니다. 원거리 착용 시 공격력 +12%','sweep','#ffa863',{melee:{sweep:.45},ranged:{atk:.12}}],
  ['split','갈래 화살','원거리 평타가 사거리 안의 다른 적 최대 2명에게 공격력의 30%씩 피해를 줍니다. 근접 착용 시 공격력 +12%','split','#74d6ff',{melee:{atk:.12},ranged:{split:.30}}],
  ['coil','방전 코일','주 대상으로 평타를 3번 맞을 때마다 옆 칸의 모든 적에게 내 최대 체력의 5%만큼 스킬 피해를 줍니다.','coil','#be99ff',{discharge:.05}],
  ['echo','메아리 수정','스킬을 쓸 때마다 체력 비율이 가장 낮은 적 한 명에게 80·120·192의 추가 스킬 피해를 줍니다.','crystal','#d3a2ff',{echoHit:80}],
].map(([id,name,desc,icon,color,stats])=>({id,name,desc,icon,color,stats}));

// Each basic item has exactly one partner. Family is for display only.
// Completed items never drop or act as ingredients.
export const ADVANCED_ITEMS=[
  ['fortress','방어','철벽 책가방','최대 체력 +22%, 방어력 +28, 받는 스킬 피해 12% 감소','shield','#71c5ff',
    {hp:.22,armor:28,resist:.12},['lunch','cover']],
  ['ace','공격','만점 채점 펜','공격력 +26%, 치명타 확률 +24%p, 평타로 깎은 적 체력의 15% 회복','aim','#ff9670',
    {atk:.26,crit:.24,drain:.15},['marker','lens']],
  ['swift','속도','질풍 깃펜','공격 속도 +40%, 스킬을 쓴 뒤 평타 2회 피해 +70%','beat','#55e1ee',
    {speed:.40,empower:.70},['watch','quill']],
  ['spectrum','스킬','오로라 잉크','스킬 피해·회복량·보호막 +36%, 시작 마나 +24','science','#cd98ff',
    {magic:.36,start:24},['ink','note']],
  ['council','지원','학생회 휘장','평타당 마나 +5, 시작 시 10초간 최대 체력의 18% 보호막. 처음에 옆 칸에 있던 아군은 이번 전투 공속 +18% (깃발과 중첩 불가)','star','#ffdb78',
    {focus:5,barrier:.18,cheer:.18},['badge','flag']],
  ['rescue','방어','응급 보호대','받는 스킬 피해 28% 감소. 체력이 35% 이하로 떨어지면 5초간 최대 체력의 30%만큼 보호막 획득 (전투당 1회)','kit','#ff9999',
    {resist:.28,emergency:.30},['mat','kit']],
  ['siphon','공격','흡수의 자','평타가 적 방어력의 80%를 무시하고 깎은 체력의 40%만큼 자신을 회복','ruler','#f9ba73',
    {pierce:.80,drain:.40},['ruler','flask']],
  ['tempo','속도','앙코르 리본','처음 6초간 공격 속도 +50%, 스킬을 쓴 뒤 평타 2회 피해 +80%','link','#ff92c7',
    {rush:.50,empower:.80},['bell','ribbon']],
  ['halo','스킬','무지개 부적','공격력과 스킬 피해·회복량·보호막 +18%, 체력이 60% 이상인 적에게 스킬 피해 +36%','spectrum','#c7a8ff',
    {atk:.18,magic:.18,opener:.36},['charm','prism']],
  ['scholar','지원','암기왕 수첩','평타당 마나 +9, 스킬 사용 시 마나 22 회복','memo','#80d4ff',
    {focus:9,refund:22},['flash','memo']],
  ['fork','공격','분열의 교본','평타로 적을 최대 2명 더 공격합니다. 근접은 주 대상 옆의 적에게 공격력의 145%씩, 원거리는 사거리 안의 다른 적에게 100%씩 피해를 줍니다.','fork','#ffcb68',
    {melee:{sweep:1.45},ranged:{split:1}},['sweep','split']],
  ['resonance','반응','공명 코일','근접은 주 대상으로 평타를 3번 맞을 때마다 옆 칸의 적 전원에게 내 최대 체력의 8%만큼 스킬 피해를 줍니다. 원거리는 스킬을 쓸 때마다 체력 비율이 가장 낮은 적 한 명에게 140·210·336의 추가 스킬 피해를 줍니다.','resonance','#d697ff',
    {melee:{discharge:.08},ranged:{echoHit:140}},['coil','echo']]
].map(([id,family,name,desc,icon,color,stats,parts])=>({id,family,name,desc,icon,color,stats,parts}));
export const ALL_ITEMS=[...ITEMS,...ADVANCED_ITEMS];
export const itemById=id=>ALL_ITEMS.find(item=>item.id===id);
const effectFor=(item,data)=>item.stats[data.range===1?'melee':'ranged']||item.stats;
const echoDamage=(amount,star)=>Math.round(amount*[1,1.5,2.4][star-1]);
export function gearDescription(item,teacher){
  if(!teacher||!item.stats.melee)return item.desc;
  const fx=effectFor(item,teacher),prefix=teacher.range===1?'근접 적용 · ':'원거리 적용 · ';
  if(fx.atk)return prefix+'공격력 +'+Math.round(fx.atk*100)+'%';
  if(fx.sweep)return prefix+'평타가 주 대상 옆의 적 최대 2명에게 공격력의 '+Math.round(fx.sweep*100)+'%씩 피해를 줍니다.';
  if(fx.split)return prefix+'평타가 사거리 안의 다른 적 최대 2명에게 공격력의 '+Math.round(fx.split*100)+'%씩 피해를 줍니다.';
  if(fx.discharge)return prefix+'주 대상으로 평타를 3번 맞을 때마다 옆 칸의 적 전원에게 내 최대 체력의 '+Math.round(fx.discharge*100)+'%만큼 스킬 피해를 줍니다.';
  return prefix+'스킬을 쓸 때마다 체력 비율이 가장 낮은 적에게 '+echoDamage(fx.echoHit,teacher.star||1)+'의 추가 스킬 피해를 줍니다.';
}
const recipes=new Map(ADVANCED_ITEMS.flatMap(o=>o.parts.map(id=>[id,o])));
export const recipeFor=id=>recipes.get(id);
export const partnerFor=id=>itemById(recipeFor(id)?.parts.find(other=>other!==id));
export const combineResult=(a,b)=>a!==b && recipeFor(a)?.parts.includes(b) ? recipeFor(a) : undefined;
export function fusionFor(u,incomingId){
  const result=recipeFor(incomingId);
  if(!u||!result)return;
  const slot=GEAR_KEYS.findIndex(key=>combineResult(u[key],incomingId)===result);
  if(slot>=0)return {slot,result};
}
export const GEAR_KEYS=Object.freeze(['item','item2','item3']);
export function equipment(u){
  const ids=[];
  if(u)for(const key of GEAR_KEYS){
    const id=u[key];
    if(id&&!ids.includes(id)&&itemById(id))ids.push(id);
  }
  return ids;
}

const builds=[
  ['ink', 'note', 'flag'],
  ['ink', 'note', 'kit'],
  ['flash', 'memo', 'flag'],
  ['quill', 'split', 'lens'],
  ['ink', 'note', 'prism'],
  ['lunch', 'ink', 'mat'],
  ['ribbon', 'marker', 'sweep'],
  ['ink', 'flash', 'memo'],
  ['charm', 'ribbon', 'bell'],
  ['cover', 'note', 'coil'],
  ['prism', 'ribbon', 'quill'],
  ['ink', 'flash', 'memo'],
  ['quill', 'marker', 'flask'],
  ['marker', 'quill', 'ruler'],
  ['ink', 'cover', 'badge'],
  ['ink', 'quill', 'prism'],
  ['ink', 'echo', 'flag'],
  ['ink', 'quill', 'ribbon'],
  ['ink', 'prism', 'watch']
];
// Each list is ordered 1★ → 2★ → 3★. Percentages are in percentage points.
const combatProfiles={
  0:{skillBase:[360,520,800],growth:{hastePct:[30,35,40]}},
  1:{style:'스킬형',atk:48,speed:.56,mpGain:28,startMp:12,skillBase:[310,455,695],growth:{stunSeconds:[.6,.7,.8]},
    passive:d=>`스매시로 ${d.base}의 피해를 주고 ${d.stunSeconds}초간 기절시킵니다.`},
  2:{skillBase:[40,45,50]},
  3:{style:'평타형',atk:50,speed:1.36,mana:88,mpGain:6,skillBase:[180,230,300],growth:{thirdPct:[70,75,80]},
    passive:d=>`기본 공격 3회마다 해당 공격의 피해가 ${d.thirdPct}% 증가합니다.`},
  4:{style:'스킬형',atk:46,speed:.54,mana:92,mpGain:29,startMp:33,skillBase:[200,330,560],
    growth:{hpPct:[30,31,32],silenceSeconds:[.65,.8,.95],refundMp:[18,19,20]},
    passive:d=>`체력 60% 이상인 적에게 이등분을 맞히면 마나를 ${d.refundMp} 돌려받습니다.`},
  5:{skillBase:[240,360,540]},
  6:{style:'평타형',atk:55,speed:1.22,mpGain:12,skillBase:[190,300,480],growth:{breakPct:[50,55,60],sweepPct:[55,60,65],brokenHitPct:[20,25,30]},
    passive:d=>`논설문으로 방어력이 낮아진 적에게 이진우의 기본 공격 피해가 ${d.brokenHitPct}% 더 들어갑니다.`},
  7:{skillBase:[180,225,330]},
  8:{style:'하이브리드',atk:66,speed:.75,mana:89,mpGain:16,skillBase:[180,225,279],
    growth:{echoPct:[5,6,7],followPct:[35,40,45]},
    passive:d=>`기본 공격마다 다음 스킬 피해가 ${d.echoPct}%씩 최대 ${4*d.echoPct}% 증가합니다. 스킬 후 기본 공격 2회는 피해 +${d.followPct}%.`},
  9:{skillBase:[90,135,205],growth:{stunSeconds:[1.5,1.6,1.7]}},
  10:{style:'평타형',openingSkill:'후열 기습',atk:48,speed:1.24,mpGain:12,skillBase:[150,240,390],growth:{stackPct:[25,30,35],ambushDamage:[225,380,630]},
    passive:d=>`뒤 두 줄에서 시작하면 적 후방으로 뛰어들어 마나 소모 없이 한 번 공격합니다. 스킬 피해는 ${d.ambushDamage}입니다. 목표 옆에 탱커가 있으면 기습이 막혀 탱커에게 일반 평타를 씁니다.`},
  11:{style:'스킬형',atk:50,speed:.54,mpGain:30,startMp:30,skillBase:[210,326,504],growth:{refundMp:[6,10,12]},
    passive:d=>`화학 반응의 첫 폭발에 맞은 적마다 마나 ${d.refundMp} 회복(최대 ${3*d.refundMp}).`},
  12:{style:'평타형',atk:50,speed:1.30,mpGain:8,startMp:10,skillBase:[95,150,235],
    growth:{shieldBase:[170,265,410],chargePct:[30,35,40],reactionPct:[40,45,50]},
    passive:d=>`기본 공격 2회마다 해당 공격의 피해가 ${d.reactionPct}% 증가합니다.`},
  13:{style:'평타형',atk:42,speed:1.32,mana:105,startMp:15,mpGain:5,skillBase:[130,150,170],growth:{finishPct:[60,75,90]},
    passive:d=>`체력이 45% 이하인 적에게 기본 공격 피해가 ${d.finishPct}% 증가합니다. 전술 지시가 없을 때는 사거리 안에서 이 조건을 만족하는 적 중 체력 비율이 가장 낮은 적부터 공격합니다.`},
  14:{skillBase:[210,315,475]},
  15:{style:'스킬형',speed:.52,mpGain:33,startMp:28,skillBase:[205,307,460],growth:{singlePct:[40,45,50]},
    passive:d=>`포물선이 한 명만 겨냥하면 피해가 ${d.singlePct}% 증가합니다.`},
  16:{skillBase:[145,175,215],growth:{giftMp:[12,15,18],cranePct:[25,30,35]}},
  17:{style:'하이브리드',mpGain:17,skillBase:[125,174,242],growth:{paintPct:[18,20,22],slowPct:[18,22,26],paintMp:[5,6,7]},
    passive:d=>`물감이 묻은 적에게 직접 기본 공격을 맞히면 마나를 ${d.paintMp} 더 얻습니다.`},
  18:{style:'스킬형',atk:43,speed:.56,mpGain:27,startMp:13,skillBase:[215,270,390],
    growth:{stunSeconds:[1,1.1,1.2],burstPct:[50,55,60]},
    passive:d=>`대상의 마나가 절반 이상이면 스킬 피해가 ${d.burstPct}% 늘어납니다.`}
};
// Keep the original movement role for pathfinding. Job and specialty
// describe what to build and how to use that teacher in a formation.
export const ROLE_NAMES=Object.freeze({
  tank:'탱커',meleeBasic:'근접 평타 딜러',meleeSkill:'근접 스킬 딜러',
  rangedBasic:'원거리 평타 딜러',rangedSkill:'원거리 스킬 딜러',hybrid:'원거리 하이브리드',support:'지원가'
});
// Jobs drive item categories. Field roles tell players where and why to deploy.
const fieldRoles=[
  '집중 회복','근접 폭딜','공속 지원','관통 사수','침묵 사수',
  '수호 탱커','광역 검사','정화 힐러','연쇄 사수','기절 탱커',
  '암살자','장판 딜러','반격 딜탱','마무리 사수','결계 탱커',
  '광역 포격','마나 지원','둔화 사수','기절 투사'
];
export const fieldFilters={
  assassin:['암살자',[10]],bruiser:['딜탱',[12]],burst:['순간 폭딜',[1,4,10,18]],
  area:['광역 공격',[6,9,11,12,15,17]],control:['군중 제어',[1,4,9,17,18]],
  protect:['보호·정화',[5,7,14]]
};
const jobs=[
  ['support','단일 힐러','spectrum','체력이 낮은 한 명을 크게 회복하고 공격 속도를 올립니다. 주력 근접 딜러의 뒤를 맡기세요.','healer'],
  ['meleeSkill','단일 폭딜','spectrum','앞줄 탱커 옆에서 적 주력과 마주 보게 두세요. 스매시는 한 명에게 큰 피해와 짧은 기절을 줍니다.'],
  ['support','공속 버퍼','council','평타 딜러 옆에 두고 마나 장비로 첫 합창을 앞당기세요. 스킬 피해 장비는 합창을 강화하지 않습니다.','buffer'],
  ['rangedBasic','직선 관통','fork','상대 탱커와 후열을 일직선으로 겨누세요. 세 번째 강화 평타와 관통 화살로 압박합니다.'],
  ['rangedSkill','고체력 침묵','spectrum','현재 체력이 가장 높은 적의 시전을 끊습니다. 상대 탱커가 마나를 모을 때 먼저 이등분을 쓰세요.'],
  ['tank','보호 탱커','fortress','앞줄 중앙에서 동료와 붙여 두세요. 모둠 활동은 자신과 바로 옆 칸의 아군을 지킵니다.'],
  ['meleeBasic','부채꼴 베기','fork','두세 명이 붙는 앞줄에서 여러 명을 베고 주 대상의 방어력을 깎습니다. 국어 2명과 수학 2명을 모으면 첫 논설문으로 보호막도 얻습니다.'],
  ['support','광역 정화','scholar','민정은과 조홍범의 침묵·공격 둔화를 아군 전체에서 지웁니다. 본인이 침묵에 걸리면 낭송할 수 없습니다.','healer'],
  ['hybrid','연쇄 공격','tempo','평타로 음파를 강화하고 스킬로 다음 평타를 강화합니다. 연계 장비와 공격 속도를 함께 챙기세요.'],
  ['tank','제어 탱커','resonance','근접 적이 몰리는 곳에 세워 여러 명을 동시에 기절시키세요. 마나 장비로 첫 기절을 앞당길 수 있습니다.'],
  ['meleeBasic','후열 기습','halo','뒤 두 줄에서 노릴 적과 같은 쪽에 두세요. 목표 옆에 탱커가 있으면 기습 피해를 막습니다. 체력이 낮아 집중 공격에 약합니다.'],
  ['rangedSkill','잔류 약품','scholar','탱커가 적을 오래 붙잡는 쪽에 두세요. 약품이 떨어진 칸에 뒤늦게 들어온 적에게도 피해를 줍니다.'],
  ['meleeBasic','보호막 반격','swift','적의 화력을 받을 앞줄에 세우세요. 보호막으로 반격한 뒤 강화 평타를 이어갑니다. 적이 뭉치면 회전 컴퍼스가 좋습니다.'],
  ['rangedBasic','마무리','ace','광역 공격으로 적의 체력을 먼저 낮추면 강화 평타로 마무리하기 쉽습니다.'],
  ['tank','제어 방어','fortress','자신과 체력 비율이 가장 낮은 아군을 지킵니다. 상대가 기절을 쓰기 전에 결계를 펼치세요.'],
  ['rangedSkill','밀집 공략','halo','적이 가장 많이 모인 곳을 노립니다. 적이 하나만 남아도 포물선의 단일 피해가 증가합니다.'],
  ['support','마나 버퍼','resonance','아군이 모두 건강해도 편지 한 번으로 스킬 마나를 채울 수 있는 동료가 있으면 편지를 보냅니다. 스킬 딜러와 함께 쓰세요.','buffer'],
  ['hybrid','공속 감소','tempo','상대 평타 딜러가 모인 쪽에 두세요. 광역으로 공격 속도를 낮추고 아군 평타를 증폭합니다.'],
  ['meleeSkill','시전 방해','halo','마나가 절반 이상 찬 적에게 강합니다. 마나가 천천히 차는 적과 마주 보고 기절을 노리세요.']
];
// Resolve the 57 profiles once. Combat, the guide and the planner read the
// same values, with no per-frame lookups or mutations of another unit's tier.
const tiers=T.map((teacher,id)=>{
  const [job,specialty,upgrade,roleTip,supportType]=jobs[id];
  const {growth={},passive,...profile}=combatProfiles[id];
  const source={...teacher,style:'',mpGain:18,startMp:0,recommend:builds[id],
    job,specialty,upgrade,roleTip,supportType,roleName:ROLE_NAMES[job],shortRole:fieldRoles[id],
    ...profile};
  return [1,1.8,3.24].map((scale,i)=>{
    const d={...source,base:source.skillBase[i],rawHp:source.hp*scale,
      hp:Math.round(source.hp*scale),atk:Math.round(source.atk*scale),
      armor:source.armor+4*i,speed:source.speed*(1+.05*i),
      startMp:source.startMp+3*i,mpGain:source.mpGain+i};
    for(const [key,values] of Object.entries(growth))d[key]=values[i];
    d.desc=source.desc(d);
    d.passive=passive?passive(d):'';
    return d;
  });
});
tiers.forEach((levels,id)=>{T[id]=levels[0]});

export function teacherAtStar(id,star=1) {
  return tiers[id][star-1];
}

export function skillDescription(t,star=1) {
  if(t.id<0)return t.desc;
  const d=teacherAtStar(t.id,star);
  return d.openingSkill?d.desc+' '+d.openingSkill+' · '+d.passive:d.desc;
}
// One explanation for each slot of the recommended three-item set.
const reasons=[
  ['든든한 한 끼의 회복량이 늘어요.', '첫 회복과 공격 속도 지원이 빨라져요.', '옆 칸 원거리 딜러가 더 자주 공격하도록 도와요.'],
  ['스매시 한 번의 피해를 높여요.', '스매시를 빨리 써서 상대의 첫 스킬을 끊어요.', '체력이 떨어져도 다음 기절까지 버틸 수 있어요.'],
  ['합창 지휘를 더 자주 써서 아군 전체의 공격 속도를 높여요.', '합창 지휘를 쓰면 다음 합창에 쓸 마나를 12 돌려받아요.', '양옆에 딜러를 배치하면 합창 전에도 공격 속도를 높여 줘요.'],
  ['공격 속도가 쌓이면 세 번째 강화 공격이 더 자주 나와요.', '평타마다 다른 적 둘도 맞혀요. 세 번째 강화 공격의 추가 피해는 주 대상만 받아요.', '세 번째 강화 공격에도 치명타가 적용돼요.'],
  ['이등분의 기본 피해가 28% 올라요. 적의 현재 체력에 비례하는 부분은 그대로예요.', '적 체력이 높을 때 첫 이등분을 써서 마나를 돌려받기 쉬워요.', '체력이 높은 적에게 이등분의 피해와 마나 환급이 함께 적용돼요.'],
  ['앞줄에서 버티며 옆 칸의 아군을 지켜요.', '모둠 활동으로 자신과 이웃에게 주는 보호막이 두꺼워져요.', '스킬 피해를 줄여 보호막을 오래 유지해요.'],
  ['논설문으로 방어력을 깎은 뒤 강화 공격을 이어 가요.', '방어력이 낮아진 적에게 기본 공격 피해를 더 줘요.', '부채꼴로 베고 나서 평타로도 적 앞줄을 함께 공격해요.'],
  ['시 낭송으로 아군 한 명당 회복하는 체력이 늘어요.', '전투가 길어질수록 전체 회복을 더 자주 쓸 수 있어요.', '시 낭송을 마칠 때 마나를 돌려받아 다음 회복을 앞당겨요.'],
  ['음파와 스킬 직후의 강화 공격을 모두 키워요.', '스킬 직후 두 번의 기본 공격에 연계 피해가 더해져요.', '초반에 음파를 강화할 기본 공격을 빠르게 쌓아요.'],
  ['앞줄에서 여러 적의 기본 공격을 견뎌요.', '주변 적이 모였을 때 첫 기절을 빨리 걸어요.', '기절이 풀린 적들이 다시 때리면 주변에 전기를 방출해요.'],
  ['체력이 높은 후열에게 기습으로 주는 스킬 피해를 늘려요.', '후열 기습이나 연표 쌓기를 쓴 뒤 평타 두 번을 더 세게 쳐요.', '기습 뒤에 빠르게 평타를 이어 가며 연표 쌓기에 쓸 마나를 모아요.'],
  ['화학 반응의 폭발에 맞는 모든 적에게 피해가 늘어요.', '적중 시 돌려받는 마나에 기본 공격 마나도 보태요.', '적중한 적이 한 명뿐이어도 추가 마나를 돌려받아요.'],
  ['운동 역학과 함께 쓰면 강화 공격이 더 자주 나가요.', '짝수 평타와 스킬 직후 네 번의 공격이 모두 강해져요. 앞줄이 뭉쳤다면 회전 컴퍼스로 바꿔 보세요.', '앞줄에서 강화 공격으로 적의 체력을 깎을수록 더 많이 회복해요.'],
  ['체력이 45% 이하인 적을 마무리하는 공격이 강해져요.', '전투 후반에 빨라진 카드로 약해진 적을 노려요.', '방어력이 높은 적에게도 기본 공격으로 마무리 피해를 줘요.'],
  ['자신과 아군을 감싸는 결계가 더 튼튼해져요.', '기본 공격을 견디며 결계를 여러 번 펼쳐요.', '결계를 펼치기 전까지 동료 앞에서 먼저 피해를 받아 내요.'],
  ['포물선이 떨어지는 곳의 모든 적에게 피해가 늘어요.', '공격 속도가 오르면 다음 구슬을 날릴 마나를 더 빨리 모아요.', '체력이 높은 적들이 모인 곳에 포물선이 떨어지면 큰 피해를 줘요.'],
  ['종이학 두 마리가 실어 나르는 회복량이 늘어요.', '종이학을 보낼 때마다 체력이 얼마 남지 않은 적에게 추가 피해를 줘요.', '회복이 필요한 앞줄 옆에서 아군이 더 자주 공격하도록 도와요.'],
  ['덧칠로 여러 적에게 주는 스킬 피해가 커져요.', '물감이 마르기 전에 더 많이 공격해 마나를 모아요.', '덧칠 직후 두 번의 공격에 물감과 리본의 효과가 겹쳐요.'],
  ['상대의 마나가 많을 때 터지는 추가 피해까지 높여요.', '체력이 높은 적에게 강화 도장이 더 아프게 들어가요.', '공격 속도를 올려 다음 도장에 쓸 마나를 더 빨리 모아요.']
];
export function gearReason(id,itemId){
  if(T[id]?.upgrade===itemId&&itemId)return T[id].roleTip;
  const slot=T[id]?.recommend?.indexOf(itemId)??-1;
  return slot<0?'':reasons[id][slot];
}

export const MONSTERS = Object.fromEntries([
  ['doze','졸음 구름','#93A9BD',280,30,8,1,.61,14,7],
  ['plane','종이비행기','#D8D2BD',225,37,4,3,.72,12,6],
  ['phone','울리는 휴대폰','#55606E',810,102,30,1,.73,16,8],
  ['chat','잡담 메아리','#B58BD0',710,135,18,4,.74,14,7],
  ['hw','밀린 숙제 더미','#8D7A5A',2200,185,38,1,.66,20,10],
  ['eve','방학 전날','#C9506A',6200,460,48,1,.77,20,10],
].map(([key,name,color,hp,atk,armor,range,speed,attackFrames,hitFrame],i)=>{
  const id=-i-1;
  return [id,{id,key,name,color,light:color,dark:color,hp,atk,armor,range,speed,attackFrames,hitFrame,mana:0,role:'몬스터'}];
}));

// 몬스터 배치도 적군이 바라보는 방향의 첫 줄부터 시작한다.
const waves = {
  1: [[3,-1]],
  2: [[2,-1],[11,-2]],
  6: [[1,-3],[5,-3],[16,-4],[18,-4]],
  11: [[1,-5],[3,-5],[5,-5],[10,-2],[15,-4],[19,-4]],
  16: [[3,-6],[1,-5],[5,-5],[16,-4],[18,-4],[24,-4]]
};
export function monsterBoard(round) {
  const board=Array(28).fill(null);
  for (const [pos,id] of waves[round]||waves[1]) board[pos]={id,star:1};
  return board;
}

// odd-r 행을 축 좌표로 변환한다. 180° 반대편 칸은 55-cell이다.
const cells=Array.from({length:56},(_,i)=>i);
const row=p=>Math.floor(p/7);
const px=p=>p%7+.5*(row(p)&1);
const q=p=>p%7-Math.floor(row(p)/2);
const D=cells.map(i=>cells.map(j=>{
  const x=q(i)-q(j), y=row(i)-row(j);
  return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y));
}));
const adjacent=cells.map(i=>cells.filter(j=>D[i][j]===1));
const STEP=18, LIMIT=24*60;
export const TACTIC_SECONDS=8;
// Both sides get the same short opening shield when more than twelve
// teachers share the field. Bench units and PvE never contribute.
export function formationShieldPct(a,b){
  if(!a?.board||!b?.board||a.monster||b.monster||a.practice||b.practice)return 0;
  const count=a.board.filter(Boolean).length+b.board.filter(Boolean).length;
  return Math.min(6,Math.max(0,count-12))*3;
}
export const laneOf=column=>column<2?0:column<5?1:2;
// 스킬 발동부터 도달까지의 틱 수. T12는 18프레임에 던지고 26프레임에 폭발한다.
const FLIGHT=[18,0,0,9,0,0,0,24,9,0,0,16,0,15,0,18,14,10,0];

function seedStream(seed) {
  let n=2166136261;
  for (const c of String(seed)) n=Math.imul(n^c.charCodeAt(0),16777619);
  return ()=>{
    n=(n+0x6D2B79F5)|0;
    let x=Math.imul(n^(n>>>15),1|n);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}

// Same rule for every seat. Resolve from the home formation before mirroring.
export const LESSONS=[
  {id:'pair',name:'짝꿍 수업',desc:'같은 줄 좌우 중 딱 한쪽에만 아군이 있으면 시작 마나 +12'},
  {id:'space',name:'자율 학습',desc:'같은 줄 좌우에 아군이 없으면 공격 속도 +12%'},
  {id:'second',name:'안전 실습',desc:'앞에서 두 번째 줄은 시작 8초간 최대 체력의 14% 보호막'},
  {id:'market',name:'교환 장터',desc:'4·8·12라운드마다 그 라운드에 쓸 무료 새로고침 2회 추가'}
];
export const lessonFor=id=>LESSONS.find(o=>o.id===id);
export function lessonApplies(id,board,p){
  if(!board[p])return false;
  if(id==='second')return row(p)===1;
  if(id!=='pair'&&id!=='space')return false;
  const neighbors=Number(p%7>0&&!!board[p-1])+Number(p%7<6&&!!board[p+1]);
  return neighbors===(id==='pair'?1:0);
}
// An extra breakpoint can activate without changing a department tier.
// The planner, the preparation panel and both sides of combat share it.
const classes=[
  {name:'이공계 특강',members:[12,14],shield:.18,
    active:(b,board)=>b[1]>=4&&board.some(c=>c?.id===11)&&board.some(c=>c?.id===12)},
  {name:'운동 역학',members:[1,12],shield:.16,active:b=>b[3]>=3&&b[5]>=3},
  {name:'번역 수업',members:[6,14],shield:.30,active:b=>jointLesson(b)&&b[2]>=2}
];
export function classBonuses(board,b=traits(board)){
  return classes.filter(c=>c.active(b,board));
}
function team(player,practice=false) {
  const board=player.monster?monsterBoard(player.monster):player.board;
  if(practice)return {board,practice:true,b:traits([]),perks:new Set(),tactic:null};
  const b=traits(board);
  return {board,b,classes:classBonuses(board,b),lesson:player.lesson,perks:new Set(player.perks||[]),tactic:player.tactic};
}

// Percentage bonuses can leave an exact half one floating-point step low
// (890 × 1.15). Correct only that representation error before rounding.
const roundStat=n=>Math.round(n+Math.abs(n)*Number.EPSILON*4);
// The planner and simulation use the same opening-row rule.
const geometryBonus={
  front:{armor:16,text:'방어력 +16'},
  basic:{atk:.12,text:'공격력 +12%'},
  caster:{power:.20,text:'스킬 피해 +20%'},
  guard:{power:.20,text:'스킬 보호막 +20%'},
  hybrid:{atk:.08,power:.08,text:'공격력·스킬 피해 +8%'}
};
export function geometryEffect(data,slot){
  if(row(slot)<2)return geometryBonus.front;
  if(data.style==='평타형')return geometryBonus.basic;
  if(data.style==='하이브리드')return geometryBonus.hybrid;
  return data.role==='탱커'?geometryBonus.guard:geometryBonus.caster;
}
// A completed item and its component share one trigger, at the stronger tier.
const uniqueEffects=new Set(['cheer','sweep','split','discharge','echoHit']);
function spawn(s,side,p,card,uid) {
  const {id,star=1}=card;
  const data=id<0?MONSTERS[id]:teacherAtStar(id,star);
  const worn=id>=0&&!s.practice?equipment(card).map(itemById):[];
  const [gear,gear2,gear3]=worn,bonus={};
  for(const item of worn){
    for(const [key,val] of Object.entries(effectFor(item,data))){
      const prev=bonus[key]||0;
      bonus[key]=uniqueEffects.has(key)?Math.max(prev,val):prev+val;
    }
  }
  const {b,perks}=s;
  const has=id=>perks.has(id);
  const combo=i=>b[i]>=2&&TRAITS[i].ids.includes(id);
  // Opening depth belongs to the player's own formation, even for the
  // mirrored team. Walking during the fight never changes this bonus.
  const geometry=combo(14)?geometryEffect(data,p):{};
  const math=data.subject==='수학'&&b[1]>=2;
  const stem=combo(6),basic=data.style==='평타형',support=data.role==='지원';
  const classic=combo(9),translation=combo(10),world=combo(11);
  const joint=jointLesson(b)&&(combo(0)||math);
  const lesson=lessonApplies(s.lesson,s.board,p)?s.lesson:null;
  const language=b[2]>=4&&combo(2)?languageBonus[b[2]][star-1]:0;
  const foreignPower=id===9?0:language/100;
  const citizen=world&&id===8 ? .08 : 0;
  const mathPower=math&&!basic ? (b[1]>=4 ? .40 : .24) : 0;
  const mathCrit=math&&basic ? (b[1]>=4 ? .48 : .28) : 0;
  const skillBonus=citizen+mathPower+(stem&&!basic ? .20 : 0)+(geometry.power||0)
    +foreignPower+(joint&&!basic ? .15 : 0)
    +(classic&&support ? .20 : 0)+(translation&&support ? .18 : 0)+(combo(18)&&id===17 ? .20 : 0);
  const maxHp=s.practice?5000:roundStat((data.rawHp??data.hp)*(1+(b[4]>=2 ? .12 : 0)+(classic&&!support ? .20 : 0)+(has('health') ? 0.18 : 0)+(bonus.hp||0)));
  const maxMp=s.practice?0:Math.ceil(data.mana*(combo(7) ? .75 : 1));
  const cell=side?27-p:28+p;
  return {
    uid,side,id,star,data,perks,gear,gear2,gear3,bonus,cell,origin:cell,moveEnd:0,step:STEP,hp:maxHp,maxHp,maxMp,
    lane:laneOf(p%7),depth:row(p),
    mp:Math.min(maxMp, (data.startMp||0)+(b[0]>=2?24:0)+(has('start')?32:0)+(bonus.start||0)+(combo(13)?32:0)+(lesson==='pair'?12:0)),
    mpGain:(data.mpGain||0)+(has('focus')?5:0)+(bonus.focus||0)+(combo(15)?6:0),
    atk:data.atk*(1+citizen+(stem&&basic ? .16 : 0)+(has('power') ? 0.22 : 0)+(bonus.atk||0)+(geometry.atk||0)
      +foreignPower+(joint&&basic ? .10 : 0)),
    armor:s.practice?30:data.armor+(classic&&!support?10:0)+(has('armor')?22:0)+(bonus.armor||0)+(geometry.armor||0)+(id===9?language:0),
    crit:Math.min(1,mathCrit+(translation&&!support ? .25 : 0)+(has('crit') ? 0.27 : 0)+(bonus.crit||0)),
    critDamage:1.8,
    power:1+(b[3]>=3 ? .30 : b[3]>=2 ? .15 : 0)+(has('magic') ? 0.25 : 0)+(bonus.magic||0)+skillBonus,
    essayShield:joint&&id===6 ? .18 : 0,
    exercise:combo(8),teamRate:1+(b[2]>=5 ? .28 : b[2]>=3 ? .16 : b[2]>=2 ? .08 : 0)+(combo(8) ? 0.4 : 0)+(has('haste') ? 0.2 : 0)
      +(combo(16) ? .30 : 0)+(lesson==='space' ? .12 : 0),
    gearRate:1+(bonus.speed||0),
    classShield:(s.classes?.find(c=>c.members.includes(id))?.shield||0)+(lesson==='second' ? .14 : 0),
    lifesteal:(has('lifesteal') ? .38 : 0)+(combo(16)&&id===10 ? .22 : 0)+(bonus.drain||0),
    gallery:combo(16)&&id===17,debate:combo(17),concert:combo(18),
    songBonus:id===2?data.base+(combo(18)?8:0):0,
    paint:null,broken:null,song:null,soup:null,echo:0,empowered:0,chargedHits:0,
    silence:0,slow:null,wardUntil:0,ambush:null,
    rescued:false,stun:0,worldShield:world&&id!==8?(b[2]===5 ? .12 : .18):0,shield:0,layers:[],
    casts:0,swings:0,target:null,active:null,attackReady:0,
  };
}

// Sample flag adjacency once, before anyone moves. One ally can benefit
// from at most one flag. A carrier cannot buff itself.
function applyFlags(group){
  // Only the strongest flag or badge counts, even on the same carrier.
  const flags=group.filter(u=>u.bonus.cheer);
  for(const u of group){
    let best=0;
    for(const v of flags)if(D[u.cell][v.cell]===1)best=Math.max(best,v.bonus.cheer);
    u.teamRate+=best;
    u.rate=attackRate(u);
  }
}
// Gear scales the team's attack speed. A 40% weapon must still give 40%
// when the wearer already has exercise, a flag or the conductor's buff.
function attackRate(u,temporary=0,slow=0){
  return (u.teamRate+temporary)*u.gearRate*(1-slow);
}
export function openingSpeed(u){
  return u.data.speed*attackRate(u,u.bonus.rush||0);
}
export function previewBoard(player) {
  const s=team(player);
  const board=s.board.map((u,i)=>u?spawn(s,0,i,u,i):null);
  applyFlags(board.filter(Boolean));
  return board;
}

// 너비 우선 탐색으로 우회로까지 확인한다. 아군 뒤에 막히더라도 돌아서 공격할 칸을 찾는다.
function stepToward(u,foes,taken,rand) {
  const queue=[u.cell],first=new Int8Array(56);
  first.fill(-1);
  first[u.cell]=u.cell;
  const parity=rand()<.5;
  for(let i=0;i<queue.length;i++) {
    const cell=queue[i], list=adjacent[cell];
    for(let j=0;j<list.length;j++){
      const n=list[parity?j:list.length-1-j];
      if(first[n]!==-1||taken[n]) continue;
      first[n]=i?first[cell]:n;
      if(foes.some(v=>v.hp>0&&D[n][v.cell]<=u.data.range)) return first[n];
      queue.push(n);
    }
  }
  return -1;
}

const byRatio=(a,b)=>a.hp*b.maxHp-b.hp*a.maxHp;
const byDist=origin=>(a,b)=>D[origin.cell][a.cell]-D[origin.cell][b.cell]||a.hp-b.hp;
// Use each team's starting coordinates so scouting and either side of a
// replay pick the same runner and path. Only an open flank is a valid order.
const homeCell=u=>u.side?55-u.cell:u.cell;
export function planFlank(own,foes,lane){
  const awayCell=u=>55-homeCell(u);
  const mark=foes.filter(v=>laneOf(awayCell(v)%7)===lane)
    .sort((a,b)=>b.depth-a.depth||a.hp-b.hp||a.uid-b.uid)[0];
  if(!mark||!mark.depth)return null;
  const goal=awayCell(mark),blocked=new Uint8Array(56);
  for(const u of own)blocked[homeCell(u)]=1;
  for(const v of foes){
    const c=awayCell(v);
    blocked[c]=1;
    if(v!==mark)for(const n of adjacent[c])blocked[n]=1;
  }
  let best=null;
  for(const runner of own){
    if(runner.data.role!=='돌격'||runner.data.range!==1||runner.id===10&&runner.depth>=2)continue;
    const start=homeCell(runner);
    if(foes.some(v=>D[start][awayCell(v)]===1))continue;
    const queue=[start],prev=new Int8Array(56).fill(-1);
    for(let i=0;i<queue.length;i++){
      const c=queue[i];
      if(D[c][goal]===1){
        const path=[];
        for(let n=c;n!==start;n=prev[n])path.push(n);
        if(!best||path.length<best.path.length)best={runner,mark,path:path.reverse()};
        break;
      }
      for(const n of adjacent[c]){
        if(blocked[n]||prev[n]!==-1)continue;
        prev[n]=c;queue.push(n);
      }
    }
  }
  return best;
}
// Target selection uses deployment cells, before anyone takes a normal step.
// Mirror both columns and tie breakers for the other seat.
export function ambushPlan(u,foes){
  if(u.id!==10||u.depth<2)return null;
  const x=px(u.cell);
  const offset=v=>Math.abs(px(v.side===u.side?55-v.cell:v.cell)-x);
  const focus=foes.filter(v=>v.id>=0&&v.depth>=1&&v.data.range>1)
    .sort((a,b)=>offset(a)-offset(b)||b.depth-a.depth||a.hp-b.hp||a.uid-b.uid)[0];
  if(!focus)return null;
  const guard=foes.filter(v=>v.data.job==='tank'&&D[focus.cell][v.cell]===1)
    .sort((a,b)=>b.hp-a.hp||a.uid-b.uid)[0];
  return {focus,target:guard||focus};
}
// In physical hex coordinates a cell is one unit across. Test distance to
// the ray through the primary, then choose the closest enemy behind it.
export function throughTarget(from,primary,others){
  const dx=px(primary)-px(from),dy=(row(primary)-row(from))*Math.sqrt(.75);
  const length2=dx*dx+dy*dy;
  let nearest=null,best=Infinity;
  for(const v of others){
    const x=px(v.cell)-px(from),y=(row(v.cell)-row(from))*Math.sqrt(.75);
    const along=x*dx+y*dy,cross=x*dy-y*dx;
    if(along>length2+1e-7 && along<best && cross*cross<=.46**2*length2){
      best=along; nearest=v;
    }
  }
  return nearest;
}
function skillTargets(u,target,friends,foes) {
  const nearby=v=>D[u.cell][v.cell]===1;
  switch(u.id) {
    case 0: return [friends.sort(byRatio)[0]];
    case 2: case 7: return friends;
    case 3:{
      const second=throughTarget(u.cell,target.cell,foes);
      return second?[target,second]:[target];
    }
    case 4: return [foes.sort((a,b)=>b.hp-a.hp)[0]];
    case 5: return [u,...friends.filter(nearby)];
    case 6: return [target,...foes.filter(v=>nearby(v)&&D[target.cell][v.cell]===1)];
    case 8: {
      const chain=[target];
      while (chain.length<3 && chain.length<foes.length)
        chain.push(foes.filter(v=>!chain.includes(v)).sort(byDist(chain[chain.length-1]))[0]);
      return chain;
    }
    case 9: return foes.filter(nearby);
    case 11: return [target,...foes.filter(v=>D[target.cell][v.cell]===1)];
    case 12: return [u,...foes.filter(nearby)];
    case 13: return foes.sort(byRatio).slice(0,3);
    case 14: return [u,...friends.filter(v=>v!==u).sort(byRatio).slice(0,1)];
    case 15: {
      // Land on the fullest cluster. Prefer the current focus when tied.
      const cluster=center=>[center,...foes.filter(v=>D[center.cell][v.cell]===1)];
      let best=cluster(target||foes[0]);
      for(const foe of foes) {
        const next=cluster(foe);
        if(next.length>best.length)best=next;
      }
      return best;
    }
    case 16: {
      // Heal the most injured first. For healthy recipients prefer an ally
      // who can spend the letter's mana immediately, not the sender.
      const need=v=>v!==u&&v.maxMp>v.mp ? v.maxMp-v.mp : Infinity;
      return friends.sort((a,b)=>byRatio(a,b)||need(a)-need(b)).slice(0,2);
    }
    case 17: return [target,...foes.filter(v=>D[target.cell][v.cell]===1)];
    default: return [target];
  }
}

// record=false면 화면에 나오지 않는 대전에서 같은 규칙으로 계산만 한다.
export function fight(a,b,seed=1,record=true) {
  const rand=seedStream(seed);
  // Only the explicit right-side training fixture can stand in for a team.
  const practice=b.practice===true,limit=practice?12*60:LIMIT;
  const sides=[team(a),team(b,practice)], units=[], armies=[[],[]], taken=new Uint8Array(56);
  // The lab measures the subject bonus alone. Do not spawn a second
  // attacker who would also deplete the dummy and distort the comparison.
  if(practice&&b.exercise){
    const partner=sides[0].board.some(c=>c?.id===1)?12:1;
    sides[0].b[8]=traits([...sides[0].board,{id:partner}])[8];
  }
  sides.forEach((s,side)=>s.board.forEach((card,p)=>{
    if(!card||p>=28) return;
    const u=spawn(s,side,p,card,units.length);
    units.push(u); armies[side].push(u); taken[u.cell]=1;
  }));
  armies.forEach(applyFlags);
  const remaining=armies.map(group=>group.length);
  const flanks=sides.map(({tactic},side)=>tactic?.plan==='flank'?
    planFlank(armies[side],armies[1-side],tactic.lane):null);
  const frames=[],events=[],schedule=[],ready=[];
  const artsProcs=[0,0];
  let tick=0;
  // Copies of the same teacher can have different stars. Keep the strongest
  // active effect, then let a weaker, later cast finish its own duration.
  function applyRate(v,key,percent,seconds=4) {
    const effects=v[key]?.filter(e=>e.end>tick&&e.percent>percent)??[];
    effects.push({percent,end:tick+seconds*60});
    v[key]=effects;
  }
  function activeRate(effects) {
    if(effects)for(const e of effects)if(e.end>tick)return e.percent/100;
    return 0;
  }
  function emit(type,from,to,value=0,extra) {
    if(!record) return;
    const e={t:tick/60,type,from:from.uid,to:to.uid,value,id:from.id,star:from.star,...extra};
    events.push(e);
    return e;
  }
  function snapshot() {
    frames.push({t:tick/60,units:units.map(u=>{
      const {uid,id,star,side,cell,origin,hp,maxHp,mp,maxMp,shield}=u;
      const y=row(cell), x=cell%7, f=Math.max(0,(u.moveEnd-tick)/u.step);
      return {uid,id,star,side,x,y,hp,maxHp,mp,maxMp,shield,
        // Capture the actual formation once. Later analysis may use an old
        // save or a player who already changed gear for the next round.
        ...(tick===0&&u.data.style?{openingSpeed:openingSpeed(u),mpGain:u.mpGain,exercise:u.exercise}:{}),...(u.gear?{item:u.gear.id}:{}),
        ...(u.gear2?{item2:u.gear2.id}:{}),...(u.gear3?{item3:u.gear3.id}:{}),
        px:px(cell)+(px(origin)-px(cell))*f, py:y+(row(origin)-y)*f,
        moving:f>0&&hp>0,stunned:u.stun>tick,boosted:!!(u.bonus.rush&&tick<360)||!!activeRate(u.soup)||!!activeRate(u.song)||u.id===10&&u.casts>0||u.empowered>0||u.chargedHits>0,
        broken:!!activeRate(u.broken),painted:!!activeRate(u.paint),
        ...(u.silence>tick?{silenced:true}:{}),...(activeRate(u.slow)?{slowed:true}:{}),
        ...(u.wardUntil>tick?{warded:true}:{}),...(activeRate(u.crane)?{crane:true}:{})};
    })});
  }
  function later(delta,fn) {
    if(!delta) return fn();
    const t=tick+delta;
    if(t<=limit) (schedule[t]??=[]).push(fn);
  }
  function wake(u,t) {
    if(t<=limit) (ready[t]??=[]).push(u);
  }
  function health(v,hpBefore,shieldBefore){
    return record?{hpBefore,hpAfter:v.hp,shieldBefore,shieldAfter:v.shield}:null;
  }
  function barrier(u,v,amount,seconds,counter=0) {
    if(v.hp<=0) return;
    const before=v.shield;
    const value=roundStat(amount);
    const layer={left:value,end:tick+60*seconds,source:u.uid,counter};
    v.layers.push(layer);
    v.layers.sort((a,b)=>a.end-b.end);
    v.shield+=value;
    emit('shield',u,v,value,{duration:seconds,...health(v,v.hp,before)});
    later(60*seconds,()=>{
      if(layer.left && v.hp>0) {
        v.shield-=layer.left;
        v.layers.splice(v.layers.indexOf(layer),1);
        layer.left=0;
      }
    });
  }
  function heal(u,v,amount) {
    if(v.hp<=0) return;
    const gain=Math.min(v.maxHp-v.hp,roundStat(amount));
    if(gain>0) {
      const before=v.hp;
      v.hp+=gain;
      emit('heal',u,v,gain,health(v,before,v.shield));
    }
  }
  function charge(u,amount) {
    if(u.hp>0&&u.maxMp) u.mp=Math.min(u.maxMp,u.mp+amount);
  }
  function damage(u,v,amount,skill=false,crit=false,reaction=false,kind=null) {
    if(v.hp<=0) return;
    // Item hits use the target's defenses but are not new attacks or casts.
    const secondary=kind==='split'||kind==='sweep',basic=!skill&&!secondary;
    const itemSpell=kind==='discharge'||kind==='echoHit';
    // Only a living, adjacent, unstunned melee guard may intercept a basic
    // attack. The guard pays the damage once. Skills ignore the interception.
    let covered;
    if(basic&&ward(v.side)===v){
      const protector=armies[v.side].filter(w=>w.hp>0&&w.stun<=tick&&
        w.data.range===1&&D[v.cell][w.cell]===1).sort((a,b)=>b.hp-a.hp)[0];
      if(protector){covered=v.uid;v=protector}
    }
    // Cards check the actual recipient at impact, including cover changes
    // during flight. Shields do not count toward the health threshold.
    const broken=activeRate(v.broken),paint=activeRate(v.paint);
    if(basic&&u.id===6&&broken)amount*=1+u.data.brokenHitPct/100;
    if(basic&&u.id===13&&v.hp<=v.maxHp*.45)amount*=1+u.data.finishPct/100;
    if(basic&&paint) {
      amount*=1+paint;
      if(u.id===17)charge(u,u.data.paintMp);
    }
    const hpBefore=v.hp,shieldBefore=v.shield;
    if(skill&&!itemSpell&&u.bonus.opener&&v.hp>=v.maxHp*.6)amount*=1+u.bonus.opener;
    // Percentage-of-current-HP damage is never amplified, but shields
    // and spell resistance still mitigate both parts of the same hit.
    if(skill&&!itemSpell&&u.id===4)amount+=u.data.hpPct/100*v.hp;
    if(skill&&v.bonus.resist)amount*=1-v.bonus.resist;
    if(skill&&v.crane)amount*=1-activeRate(v.crane);
    const armor=v.armor*(1-broken)*(u.perks.has('pierce') ? 0.35 : 1)*Math.max(0,1-(u.bonus.pierce||0));
    const raw=Math.max(1,roundStat(amount*(skill?1:100/(100+armor))));
    let loss=raw,blockedBy,counter=0;
    while(v.layers.length&&loss>0) {
      const l=v.layers[0], blocked=Math.min(l.left,loss);
      if(l.counter && kind!=='counter' && u.hp>0){
        counter+=l.counter;
        l.counter=0;
      }
      if(record)(blockedBy??=[]).push([l.source,blocked]);
      v.shield-=blocked; l.left-=blocked; loss-=blocked;
      if(!l.left) v.layers.shift();
    }
    const dealt=Math.min(v.hp,loss);
    v.hp-=dealt;
    emit('hit',u,v,raw,{skill,crit,blocked:raw-loss,...(kind?{kind}:{}),...(blockedBy?{blockedBy}:{}),...health(v,hpBefore,shieldBefore),
      ...(covered==null?{}:{covered}),...(reaction?{reaction:true}:{})});
    if(counter && v.hp>0){
      emit('counter',v,u,0,{flight:.15});
      later(9,()=>damage(v,u,counter,true,false,false,'counter'));
    }
    if(basic&&u.lifesteal) heal(u,u,u.lifesteal*dealt);
    if(basic&&u.gallery&&u.hp>0&&dealt>0){
      const mate=armies[u.side].filter(w=>w.hp>0&&w.hp<w.maxHp).sort(byRatio)[0];
      if(mate)heal(u,mate,.22*dealt);
    }
    if(v.hp===0) {
      cancelWindup(v);
      taken[v.cell]=0;
      remaining[v.side]--;
      emit('death',u,v);
      const arts=sides[u.side].b[5];
      if(arts>=2&&artsProcs[u.side]<3){
        artsProcs[u.side]++;
        for(const mate of armies[u.side]) heal(u,mate,(arts>=3 ? .07 : .04)*mate.maxHp);
      }
    } else {
      // Secondary bolts and arcs are part of the original swing, not extra mana events.
      if(!secondary)charge(v,Math.min(18,Math.ceil(90*raw/v.maxHp)));
      if(v.debate&&dealt>0&&v.hp<=v.maxHp*.55){
        v.debate=false;
        barrier(v,v,.16*v.maxHp,5);
      }
      if(v.bonus.emergency&&!v.usedKit&&v.hp<=.35*v.maxHp){
        v.usedKit=true;
        barrier(v,v,v.maxHp*v.bonus.emergency,5);
      }
      if(!v.rescued&&v.hp<.4*v.maxHp&&v.perks.has('rescue')) {
        v.rescued=true;
        heal(v,v,.24*v.maxHp);
      }
      if(basic&&v.bonus.discharge){
        v.contacts=(v.contacts||0)+1;
        if(v.contacts%3===0){
          emit('gear',v,v,0,{kind:'discharge'});
          for(const w of armies[u.side])if(w.hp>0&&D[v.cell][w.cell]===1)
            damage(v,w,v.maxHp*v.bonus.discharge,true,false,false,'discharge');
        }
      }
    }
    return v;
  }
  function cancelWindup(v) {
    // 이미 날아간 투사체는 적중한다. 아직 준비 중인 동작만 끊는다.
    if(v.active) {
      if(v.active.type==='skill'&&!v.active.ambush) charge(v,v.maxMp);
      if(record) v.active.event.cancelAt=tick/60;
      v.active=null;
    }
  }
  function control(u,v,type,duration,percent=0) {
    if(v.hp<=0||(!v.maxMp&&type==='silence'))return;
    if(v.wardUntil>tick){
      v.wardUntil=0;
      emit('resist',v,v,0,{effect:type});
      return;
    }
    if(type==='slow')applyRate(v,'slow',percent,duration);
    else{
      v[type]=Math.max(v[type],tick+Math.round(duration*60));
      if(type==='stun'||v.active?.type==='skill')cancelWindup(v);
    }
    emit(type,u,v,percent||duration,{duration});
  }
  function attackGear(u,target,flight,amount,crit,reaction){
    const {sweep,split}=u.bonus;
    const extra=u.atk*(sweep||split);
    const nearby=(origin,range)=>armies[target.side].filter(v=>v!==origin&&v!==target&&v.hp>0&&
      (!v.ambush||tick>=v.moveEnd||v.ambush.target===u)&&D[origin.cell][v.cell]<=range)
      .sort(byDist(origin)).slice(0,2);
    // Lock bolts on release. A melee arc follows the actual point of impact.
    const bolts=split&&nearby(u,u.data.range);
    if(bolts)for(const v of bolts)emit('gear',u,v,0,{kind:'split',flight:flight/60});
    later(flight,()=>{
      const primary=damage(u,target,amount,false,crit,reaction);
      if(!bolts&&!primary)return;
      const others=bolts||nearby(primary,1);
      if(sweep&&others.length)emit('gear',u,primary,0,{kind:'sweep'});
      for(const v of others)if(v!==primary&&v.hp>0)
        damage(u,v,extra,false,false,false,split?'split':'sweep');
    });
  }
  function resolveSkill(u,targets,flight,interval,ambush) {
    if(u.bonus.refund)charge(u,u.bonus.refund);
    const d=u.data;
    const power=u.power*(1+(d.echoPct||0)/100*u.echo);
    const base=d.base;
    u.echo=0;
    if(u.id===8||u.bonus.empower)u.empowered=2;
    // The opening spell triggers cast gear, but is not a Timeline stack.
    if(ambush){
      damage(u,targets[0],d.ambushDamage*power,true,false,false,'ambush');
      return;
    }
    const n=u.casts++;
    if(u.essayShield&&n===0)barrier(u,u,u.maxHp*u.essayShield,4);
    if(u.id===10) u.atk+=d.stackPct/100*u.baseAtk;
    // Recharging refreshes the four attacks. The ribbon's two charges
    // remain independent even when both bonuses apply to the same hit.
    if(u.id===12)u.chargedHits=4;
    if(u.id===11){
      // Lock a hex at release. A dead target cannot carry the pool away.
      const cell=targets[0].cell;
      for(let pulse=0;pulse<3;pulse++){
        later(flight+pulse*36,()=>{
          let refunds=0;
          const inside=armies[1-u.side].filter(v=>v.hp>0&&D[cell][v.cell]<=1);
          emit('pool',u,u,pulse,{cell,targets:inside.map(v=>v.uid)});
          for(const v of inside){
            damage(u,v,base*power*(pulse ? .16 : .80),true,false,false,pulse?'residue':'splash');
            if(!pulse && refunds++<3)charge(u,d.refundMp);
          }
        });
      }
      return;
    }
    for(let i=0;i<targets.length;i++) {
      const v=targets[i];
      later(flight+i*interval,()=>{
        if(v.hp<=0) return;
        const hit=amount=>damage(u,v,amount*power,true);
        switch(u.id) {
          case 0:
            heal(u,v,base*power); applyRate(v,'soup',d.hastePct);
            emit('haste',u,v,d.hastePct,{duration:4,...health(v,v.hp,v.shield)});
            break;
          case 1: case 9: hit(base); control(u,v,'stun',d.stunSeconds); break;
          case 2:
            applyRate(v,'song',u.songBonus,5);
            emit('haste',u,v,u.songBonus,{duration:5,...health(v,v.hp,v.shield)});
            break;
          case 3: hit(base*1.5**n*(targets.length===1?1:i===0 ? .8 : .4)); break;
          case 4:
            if(v.hp>=v.maxHp*.6)charge(u,d.refundMp);
            hit(base);
            control(u,v,'silence',d.silenceSeconds);
            break;
          case 5: barrier(u,v,base*power,4); break;
          case 6:
            hit(i===0?base:base*d.sweepPct/100);
            if(i===0)applyRate(v,'broken',d.breakPct);
            break;
          case 7:
            if(v.silence>tick||activeRate(v.slow)){
              v.silence=0; v.slow=null;
              emit('cleanse',u,v);
            }
            heal(u,v,base*power);
            break;
          case 8: hit(base); break;
          case 10: hit(base); break;
          case 12: if(v===u) barrier(u,v,d.shieldBase*power,4,base*power*.4); else hit(base); break;
          case 13: hit(base); break;
          case 14: barrier(u,v,base*power,4); v.wardUntil=tick+240; break;
          case 15: hit(base*(targets.length===1?1+d.singlePct/100:1)); break;
          case 16:
            heal(u,v,base*power);
            if(sides[u.side].b[2]===5){
              applyRate(v,'crane',d.cranePct,3);
              emit('crane',u,v,d.cranePct,{duration:3});
            }
            if(v!==u){
              const before=v.mp;
              charge(v,d.giftMp);
              if(v.mp>before)emit('mana',u,v,v.mp-before);
            }
            break;
          case 17: hit(base); applyRate(v,'paint',d.paintPct); control(u,v,'slow',2,d.slowPct); break;
          case 18: hit(base*(v.maxMp>0&&v.mp*2>=v.maxMp?1+d.burstPct/100:1)); control(u,v,'stun',d.stunSeconds); break;
        }
      });
    }
  }
  const orderFor=side=>tick<TACTIC_SECONDS*60?sides[side].tactic:null;
  const weakest=(a,b)=>a.hp-b.hp||a.uid-b.uid;
  function ward(side){
    const o=orderFor(side);
    if(o?.plan!=='cover')return null;
    return armies[side].filter(v=>v.hp>0&&v.lane===o.lane).sort(weakest)[0];
  }
  function move(u,dest,rush=false){
    taken[u.cell]=0; taken[dest]=1;
    u.origin=u.cell; u.cell=dest;
    u.step=rush?STEP*2/3:STEP;
    u.moveEnd=tick+u.step;
    wake(u,u.moveEnd);
  }
  function act(u) {
    if(!u.hp) return;
    if(tick<u.stun) return wake(u,u.stun);
    // Only the intended victim or intercepting guard sees the approach early.
    const foes=armies[1-u.side].filter(v=>v.hp>0&&(!v.ambush||tick>=v.moveEnd||v.ambush.target===u));
    if(!foes.length)return wake(u,tick+6);
    const d=u.data;
    const valid=v=>v?.hp>0&&D[u.cell][v.cell]<=d.range;
    // Resolve one committed landing attack before returning to team orders.
    if(u.ambush&&!valid(u.ambush.target))u.ambush=null;
    if(u.ambush)u.target=u.ambush.target;
    const order=u.ambush?null:orderFor(u.side);
    if(order?.plan==='cover'&&d.range===1){
      const ally=ward(u.side);
      if(ally&&ally!==u){
        const close=foes.filter(valid).sort(byDist(ally));
        if(D[u.cell][ally.cell]===1){
          if(!close.length)return wake(u,tick+6);
          u.target=close[0];
        }else if(close.length&&D[close[0].cell][ally.cell]===1){
          u.target=close[0];
        }else{
          const dest=stepToward(u,[ally],taken,rand);
          if(dest>=0)return move(u,dest);
        }
      }
    }else if(order?.plan==='flank'){
      const run=flanks[u.side];
      if(run?.runner===u){
        // A moving defender can cut the route. Never reassign the order
        // after contact, a blocked step or the original target's death.
        const next=run.path.shift(),dest=u.side?55-next:next;
        if(next!=null&&run.mark.hp>0&&!taken[dest]&&!foes.some(valid)&&
          !foes.some(v=>v!==run.mark&&D[dest][v.cell]===1))return move(u,dest);
        flanks[u.side]=null;
        if(valid(run.mark)&&!foes.some(v=>v!==run.mark&&valid(v)))u.target=run.mark;
      }
    }else if(order&&(order.plan==='focus'||order.plan==='charge')){
      // Enemy columns are reversed, as in the scout view. The starting
      // formation fixes lane and depth so a moving target can't switch lanes.
      const targets=foes.filter(v=>2-v.lane===order.lane);
      const priority=order.plan==='focus'?weakest:(a,b)=>a.depth-b.depth||b.hp-a.hp;
      const mark=targets.sort(priority)[0];
      if(mark){
        if(valid(mark))u.target=mark;
        else if(!foes.some(valid)){
          // A distant order may guide the approach, never pull a unit
          // through a fight or make a shooter leave firing range.
          const dest=stepToward(u,[mark],taken,rand);
          if(dest>=0)return move(u,dest,order.plan==='charge');
          // A screened target cannot freeze attackers. Fight the screen.
        }
      }
    }
    // A called focus takes priority over opportunistic finishing shots.
    if(u.id===13&&!order){
      const finish=foes.filter(v=>valid(v)&&v.hp<=v.maxHp*.45).sort(byRatio)[0];
      if(finish)u.target=finish;
    }
    if(!valid(u.target)) u.target=foes.filter(valid).sort(byDist(u))[0];
    const target=u.target;
    if(!target) {
      const dest=stepToward(u,foes,taken,rand);
      if(dest===-1) return wake(u,tick+6);
      return move(u,dest);
    }
    const canCast=!u.ambush&&u.silence<=tick&&u.maxMp>0&&u.mp>=u.maxMp;
    const healer=u.id===0||u.id===7||u.id===16;
    // The landing opportunity is spent once. A screened or silenced
    // assassin can only make an ordinary attack. Never redirect the spell.
    const ambush=u.ambush?.focus===target&&u.silence<=tick;
    u.ambush=null;
    const skill=ambush||canCast&&(!healer||armies[u.side].some(v=>v.hp>0&&(
      v.hp<v.maxHp||(u.id===7&&(v.silence>tick||activeRate(v.slow)))||(u.id===16&&v!==u&&v.mp<v.maxMp&&v.maxMp-v.mp<=d.giftMp)
    )));
    if(!skill&&tick<u.attackReady) return wake(u,Math.min(tick+6,u.attackReady));
    const temporary=activeRate(u.song)+activeRate(u.soup)+(tick>=900 ? .65 : 0)+(tick<360?u.bonus.rush||0:0);
    const slow=activeRate(u.slow),haste=attackRate(u,temporary,slow);
    // High haste must shorten the animation too. Otherwise the wake-up at
    // its end can silently override a shorter cooldown.
    const speed=skill?1:haste;
    const windup=Math.round((skill?d.castFrame:d.hitFrame)*2/speed);
    const length=Math.round((skill?d.skillFrames:d.attackFrames)*2/speed);
    const flight=skill ? FLIGHT[u.id] : (d.range>1 ? 9 : 0);
    const type=skill?'skill':'attack';
    let targets=skill ? skillTargets(u,target,armies[u.side].filter(v=>v.hp>0),foes) : [target];
    let interval=skill&&u.id===8?7:0;
    const aimAtSkill=skill&&(u.id===4||u.id===13||u.id===15);
    const event=emit(type,u,targets[0]||target,0,record?{
      ...(ambush?{kind:'ambush'}:{}),
      delay:windup/60,flight:flight/60,duration:length/60,interval:interval/60,
      // 중단된 동작은 차례를 넘기지 않는다. 아군 대상 스킬도 적을 향한 방향은 따로 보관한다.
      variant:skill?u.casts:u.swings,aim:aimAtSkill?targets[0].uid:target.uid,targets:targets.map(v=>v.uid)
    }:null);
    const action={type,event,ambush};
    u.active=action;
    if(!skill)u.attackReady=tick+Math.round(60/(d.speed*haste));
    else if(!ambush)u.mp=0;
    later(windup,()=>{
      if(!u.hp||u.active!==action) return;
      u.active=null;
      if(skill) {
        const alive=armies[1-u.side].filter(v=>v.hp>0&&(!v.ambush||tick>=v.moveEnd||v.ambush.target===u));
        if(!alive.length||(ambush&&!valid(target))) {
          if(record) event.cancelAt=tick/60;
          return;
        }
        const focus=valid(target)?target:alive.filter(valid).sort(byDist(u))[0];
        if(!focus && ![0,2,4,5,7,12,13,14,15,16].includes(u.id)) {
          charge(u,u.maxMp);
          if(record) event.cancelAt=tick/60;
          return;
        }
        targets=skillTargets(u,focus,armies[u.side].filter(v=>v.hp>0),alive);
        if(u.id===3&&targets.length===2)interval=6;
        if(record) {
          event.interval=interval/60;
          if(u.id===11)event.cell=targets[0].cell;
          event.aim=aimAtSkill?targets[0].uid:focus?.uid??target.uid;
          event.targets=targets.map(v=>v.uid);
          event.to=event.targets[0]??u.uid;
        }
        if(u.bonus.echoHit){
          const enemy=alive.sort(byRatio)[0],amount=echoDamage(u.bonus.echoHit,u.star);
          emit('gear',u,enemy,0,{kind:'echoHit',flight:.2});
          later(12,()=>damage(u,enemy,amount,true,false,false,'echoHit'));
        }
        resolveSkill(u,targets,flight,interval,ambush);
      } else {
        if(!valid(target)) {
          u.attackReady=tick;
          if(record) event.cancelAt=tick/60;
          return;
        }
        u.swings++;
        const crit=rand()<u.crit;
        let multiplier=1;
        if(u.id===3&&u.swings%3===0)multiplier+=d.thirdPct/100;
        const reaction=u.id===12&&u.swings%2===0;
        if(reaction)multiplier*=1+d.reactionPct/100;
        if(u.chargedHits>0){
          multiplier*=1+d.chargePct/100;
          u.chargedHits--;
        }
        if(u.empowered){
          if(u.id===8)multiplier*=1+d.followPct/100;
          multiplier*=1+(u.bonus.empower||0);
          u.empowered--;
        }
        if(u.id===8)u.echo=Math.min(4,u.echo+1);
        if(u.bonus.stack&&u.swings<=6){
          u.gearRate+=u.bonus.stack;
          // Shorten the interval from this attack to the next, without
          // altering the current animation or interrupting its release.
          u.attackReady=tick-windup+Math.round(60/(d.speed*attackRate(u,temporary,slow)));
        }
        const amount=u.atk*multiplier*(crit?u.critDamage:1);
        charge(u,u.mpGain);
        if(u.bonus.sweep||u.bonus.split)
          attackGear(u,target,flight,amount,crit,reaction);
        else later(flight,()=>damage(u,target,amount,false,crit,reaction));
      }
    });
    wake(u,tick+length);
  }

  // Reserve each landing exactly once. A screened or full rear line never
  // permits sharing a cell. No invulnerability, free turn or second jump.
  const dives=units.filter(u=>u.id===10&&u.depth>=2&&!sides[u.side].practice)
    .map(u=>[u,ambushPlan(u,armies[1-u.side])]);
  for(const [u,plan] of dives){
    if(!plan)continue;
    const {target,focus}=plan;
    const dest=adjacent[target.cell].filter(c=>!taken[c]).sort((a,b)=>
      D[a][u.cell]-D[b][u.cell]||(u.side?b-a:a-b))[0];
    if(dest==null)continue;
    u.ambush=plan;
    taken[u.cell]=0;taken[dest]=1;
    u.cell=dest;u.step=u.moveEnd=24;
    emit('leap',u,target,0,{duration:.4,guarded:target!==focus,focus:focus.uid});
  }
  const formationShield=formationShieldPct(a,b)/100;
  for(const u of units) {
    u.baseAtk=u.atk;
    if(formationShield)barrier(u,u,formationShield*u.maxHp,3);
    if(u.classShield) barrier(u,u,u.maxHp*u.classShield,8);
    if(u.worldShield) barrier(u,u,u.maxHp*u.worldShield,8);
    if(u.perks.has('barrier')) barrier(u,u,u.maxHp*.21,10);
    if(u.bonus.barrier) barrier(u,u,u.maxHp*u.bonus.barrier,10);
    if(!sides[u.side].practice)wake(u,u.moveEnd);
  }

  for(;tick<=limit;tick++) {
    if(schedule[tick]) for(const callback of schedule[tick]) callback();
    const end=!remaining[0]||!remaining[1]||tick===limit;
    const batch=ready[tick];
    if(!end&&batch) {
      // 한 틱에 같은 칸을 노리거나 동시에 행동할 때 선공 팀이 고정되지 않는다.
      for(let i=batch.length-1;i>0;i--) {
        const j=Math.floor(rand()*(i+1));
        [batch[i],batch[j]]=[batch[j],batch[i]];
      }
      for(const u of batch) act(u);
    }
    if(record&&(tick%6===0||end)) snapshot();
    if(end) break;
  }

  // 종이 울리면 준비 중인 동작을 끊고, 팀별 남은 체력 비율의 합을 비교한다.
  for(const u of units) cancelWindup(u);
  const score=armies.map(group=>group.reduce((sum,u)=>sum+Math.round(u.hp/u.maxHp*10000),0));
  const winner=score[0]===score[1]?-1:score[0]>score[1]?0:1;
  const remainingCost=armies.map(group=>group.reduce((sum,u)=>u.hp>0&&u.id>=0?sum+unitValue(u):sum,0));
  return {winner,remaining,remainingCost,duration:tick/60+(practice?0:1),frames,events};
}
