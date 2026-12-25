function setup(){
 const s=SpreadsheetApp.getActiveSpreadsheet();
 PropertiesService.getScriptProperties().setProperty('sheet',s.getId());
 if(!s.getSheetByName('CAM'))s.insertSheet('CAM').appendRow(['ID','受付日時','名前','秒','正解数','困った回数','JSON（以降連結）']);
}
function doPost(e){
 const raw=e.postData.contents;
 if(raw.length>900000)throw Error('size');
 const r=JSON.parse(raw);
 if(!/^[0-9a-f-]{36}$/.test(r.id)||!Number.isFinite(r.seconds)||typeof r.name!=='string'||!Array.isArray(r.issues)||!Number.isInteger(r.score))throw Error('format');
 const lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
 const s=SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheet')).getSheetByName('CAM');
 if(!s.getRange('A:A').createTextFinder(r.id).matchEntireCell(true).findNext()){
 s.appendRow([r.id,new Date(),"'"+r.name.slice(0,60),r.seconds,r.score,r.issues.length,...JSON.stringify(r).match(/[\s\S]{1,30000}/gu).map(x=>"'"+x)]);
 SpreadsheetApp.flush();
 }
 return ContentService.createTextOutput(r.id);
 }finally{lock.releaseLock()}
}
