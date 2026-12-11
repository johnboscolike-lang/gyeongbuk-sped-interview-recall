/* dev/screens.js — 배치 검사와 미리보기에서 띄우는 화면 목록. [이름, 앱 안에서 실행할 코드] */
"use strict";
const DEV_SCREENS = [
  ["오늘", "go('home')"],
  ["회독", "go('lib')"],
  ["회독-시트", "go('home');roundSheet(1)"],
  ["회독-선택영역", "go('lib');document.querySelector('details.axis.opt').open=true"],
  ["학습", "startSession({stage:1,all:true},true)"],
  ["학습-정답", "startSession({stage:2,all:true},true);reveal()"],
  ["학습-긴카드", "startSession({ids:['f11','p02','p10'],all:true},true);reveal()"],
  ["자동재생-고르기", "ap=null;go('auto')"],
  ["자동재생", "startAuto(CARDS.filter(c=>c.stage===1).map(c=>c.id),'1회독 핵심');apJump(1);apStop();auto()"],
  ["이해자동암기", "startAuto(UND.map(c=>c.id),'이해 자동암기',{free:true});apJump(1);apStop();auto()"],
  ["서브노트", "NV.q='';NV.stage=0;NV.deck='policy';NV.hide=false;go('notes')"],
  ["서브노트-문항", "NV.q='';NV.stage=0;NV.deck=NOTE_QS;go('notes')"],
  ["문항자동재생", "startAuto(QS.map(q=>q.id),'예상 문항 답안 틀',{free:true});apJump(1);apStop();auto()"],
  ["마인드맵", "MM.deck='six';go('map')"],
  ["주제시트", "go('lib');topicSheet('frame','답변 틀')"],
  ["면접", "closeSheet(true);iv=null;IVF.group='all';IVF.card='';IVF.topic='';go('iv')"],
  ["면접-구상", "ivStart(['g1'],'one')"],
  ["면접-답변", "ivStart(['e2'],'one')"],
  ["면접-돌아보기", "ivStart(['e2'],'one');ivNextQ(false)"],
  ["세트-돌아보기", "ivStart(pickSet(),'set');iv.phase='answer';iv.room0=Date.now()-600000;iv.i=3;iv.secs=[280,170,150];iv.first=[null,3.2,6.1];ivNextQ(false)"],
  ["기록", "ivLeave();go('log')"]
];
