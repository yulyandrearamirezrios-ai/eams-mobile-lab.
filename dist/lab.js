'use strict';
(function(scope){
  const KEY='eams-android-practice-v1';
  const seed=[
    ['EAMS-001','Laptop','HP EliteBook 840','Bogotá','Ana Torres','Deployed'],
    ['EAMS-002','Desktop','Dell OptiPlex 7010','Medellín','','In Inventory'],
    ['EAMS-003','Tablet','Samsung Galaxy Tab','Bogotá','Luis Díaz','Deployed'],
    ['EAMS-004','Laptop','Lenovo ThinkPad T14','Cali','','In Inventory'],
    ['EAMS-005','Monitor','Dell P2422H','Bogotá','','Retired'],
    ['EAMS-006','Laptop','HP ProBook 440','Medellín','Sara Ruiz','Deployed'],
    ['EAMS-007','Desktop','HP ProDesk 600','Cali','Mateo Gil','Deployed'],
    ['EAMS-008','Laptop','Dell Latitude 5440','Bogotá','','In Inventory']
  ];
  const samples=()=>seed.map(([serial,type,model,site,owner,status])=>({serial,type,model,site,owner,status}));
  const external={'EAMS-001':'Ana Torres','EAMS-003':'Luis Díaz','EAMS-006':'Sara Ruiz','EAMS-007':'Otro responsable'};
  const fail=(message,status)=>{throw Object.assign(Error(message),{status})};
  const serialOf=s=>String(s??'').trim().toUpperCase();
  function clean(s){const text=String(s??'').trim();if(text.length>100||/[\x00-\x1f\x7f-\x9f]/.test(text))fail('Usa texto sin saltos de línea, de hasta 100 caracteres.',400);return text;}
  function create(getStorage){
    let assets=samples(), trace=null, storage;
    try{storage=getStorage();const saved=JSON.parse(storage.getItem(KEY));if(Array.isArray(saved)&&saved.every(a=>a&&['serial','type','model','site','owner','status'].every(k=>typeof a[k]==='string')))assets=saved;}catch{}
    function commit(next){assets=next;try{storage.setItem(KEY,JSON.stringify(assets));}catch{}}
    function get(s){return assets.find(a=>a.serial===serialOf(s))||fail('Activo no encontrado.',404);}
    function api(path,data){
      const method=data?'POST':'GET', payload=data?Object.fromEntries(new URLSearchParams(data)):null;
      try{
        let result,status=200;
        if(path==='/api/assets'&&!data)result=assets.map(a=>({...a}));
        else if(path==='/api/assets'){
          const serial=serialOf(payload.serial), {type}=payload, model=clean(payload.model), site=clean(payload.site);
          if(!/^[A-Z0-9_-]{2,40}$/.test(serial))fail('Serial inválido: usa 2 a 40 letras, números, guiones o guion bajo.',400);
          if(!['Laptop','Desktop','Tablet','Monitor'].includes(type))fail('Tipo inválido.',400);
          if(!model||!site)fail('Modelo y sede son obligatorios.',400);
          if(assets.some(a=>a.serial===serial))fail('Ese serial ya está registrado.',400);
          result={serial,type,model,site,owner:'',status:'In Inventory'};commit([...assets,result]);status=201;
        } else if(path==='/api/lifecycle'&&data){
          const a=get(payload.serial);
          switch(payload.action){
            case 'deploy': {
              if(a.status!=='In Inventory')fail('Solo se puede asignar un activo disponible.',409);
              const owner=clean(payload.owner);if(!owner)fail('Escribe un responsable ficticio.',400);
              result={...a,owner,status:'Deployed'};break;
            }
            case 'return':
              if(a.status!=='Deployed')fail('Solo se puede devolver un activo asignado.',409);
              result={...a,owner:'',status:'In Inventory'};break;
            case 'retire':
              if(a.status!=='In Inventory')fail('Devuelve el activo al inventario antes de retirarlo.',409);
              result={...a,status:'Retired'};break;
            default: fail('Acción inválida.',400);
          }
          commit(assets.map(item=>item.serial===a.serial?result:item));
        } else if(path==='/api/audit'&&!data){
          const rows=assets.filter(a=>a.status==='Deployed').map(a=>{
            const other=external[a.serial]??null;
            return {serial:a.serial,owner:a.owner,external:other,result:other===null?'No existe en fuente':other.toLowerCase()===a.owner.toLowerCase()?'Match':'Owner no coincide'};
          });result={total:rows.length,matched:rows.filter(r=>r.result==='Match').length,rows};
        } else fail('Ruta no disponible en la demo.',404);
        if(method==='POST')trace={method,path,payload,status,result};
        return structuredClone(result);
      }catch(err){if(method==='POST')trace={method,path,payload,status:err.status??500,result:{error:err.message}};throw err;}
    }
    function reset(){trace=null;commit(samples());}
    return {api,get:s=>({...get(s)}),reset,trace:()=>structuredClone(trace)};
  }
  const factory={create};
  if(typeof module!=='undefined'&&module.exports)module.exports=factory;
  else scope.EAMSLab=create(()=>scope.localStorage);
})(globalThis);
