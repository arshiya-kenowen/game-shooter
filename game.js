import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = id => document.getElementById(id);
const weapons = [
  {name:'VANGUARD AR',type:'ASSAULT RIFLE',damage:25,rate:125,mag:30,reserve:150,reload:1.65,spread:.018,auto:true,color:0xc6a46b},
  {name:'LONGSHOT',type:'SNIPER RIFLE',damage:100,rate:950,mag:5,reserve:35,reload:2.1,spread:.002,auto:false,color:0x687f8c},
  {name:'BREACHER',type:'SHOTGUN',damage:17,rate:720,mag:8,reserve:48,reload:1.9,spread:.09,pellets:8,auto:false,color:0x9c7751},
  {name:'SIDEKICK',type:'PISTOL',damage:22,rate:260,mag:15,reserve:90,reload:1.25,spread:.025,auto:false,color:0x606b74},
  {name:'VIPER SMG',type:'SMG',damage:17,rate:75,mag:32,reserve:192,reload:1.5,spread:.035,auto:true,color:0x516b61},
  {name:'IRON RAIN',type:'MACHINE GUN',damage:19,rate:95,mag:80,reserve:240,reload:3.0,spread:.045,auto:true,color:0x6b705d},
  {name:'ATLAS',type:'ROCKET LAUNCHER',damage:145,rate:1200,mag:1,reserve:8,reload:2.5,spread:.008,auto:false,color:0x6c8061}
];
const missions = [
  {name:'OPERATION: DUSTLINE',objective:'SECURE THE URBAN DISTRICT',count:8,enemyHP:70,speed:2.1},
  {name:'OPERATION: IRON VEIL',objective:'CLEAR THE MILITARY OUTPOST',count:12,enemyHP:90,speed:2.35},
  {name:'OPERATION: LAST LIGHT',objective:'ELIMINATE ALL HOSTILES',count:16,enemyHP:115,speed:2.6}
];
let scene,camera,renderer,clock,player,weaponGroup,weaponMesh,raycaster,ground,keys={},enemies=[],obstacles=[],bullets=[],effects=[];
let running=false,paused=false,gameStarted=false,health=100,armor=75,kills=0,score=0,wave=0,activeWeapon=0,ammo=[],reserve=[],lastShot=0,reloading=false,reloadTimer=0,velocityY=0,onGround=true,isSprinting=false,isCrouching=false,damageCooldown=0,mouseDown=false,elapsed=0;
let sensitivity=1,masterVolume=.7,audioCtx=null,quality='high',missionKills=0,remainingToSpawn=0,spawnTimer=0,weaponRecoil=0,walkTime=0;
const worldSize=100;
const mat=(color,rough=.8,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const mats={ground:mat(0x77766c),road:mat(0x292f32),concrete:mat(0x858984),dark:mat(0x303a3d),glass:mat(0x263f4a,.25,.6),sand:mat(0x9a8665),crate:mat(0x6c5940),metal:mat(0x53616a,.4,.7),enemy:mat(0x8b332b),enemyDark:mat(0x252c31),lime:mat(0xc7ff4a,.3,.2)};
function init(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x87969a);scene.fog=new THREE.Fog(0x87969a,45,125);
  camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.1,220);
  renderer=new THREE.WebGLRenderer({antialias:quality!=='low',powerPreference:'high-performance'});renderer.domElement.className='webgl';renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='high'?1.8:1.2));renderer.shadowMap.enabled=quality!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;$('game').appendChild(renderer.domElement);
  clock=new THREE.Clock();raycaster=new THREE.Raycaster();scene.add(new THREE.HemisphereLight(0xc8e0e5,0x524b3e,2.0));
  const sun=new THREE.DirectionalLight(0xffe7c5,3.0);sun.position.set(-25,40,20);sun.castShadow=true;sun.shadow.mapSize.set(quality==='high'?2048:1024,quality==='high'?2048:1024);sun.shadow.camera.left=-65;sun.shadow.camera.right=65;sun.shadow.camera.top=65;sun.shadow.camera.bottom=-65;scene.add(sun);
  createMap();player=new THREE.Group();player.position.set(0,0,18);scene.add(player);camera.position.set(0,1.65,0);player.add(camera);camera.rotation.order='YXZ';createWeapon();ammo=weapons.map(w=>w.mag);reserve=weapons.map(w=>w.reserve);updateWeaponUI();updateHUD();window.addEventListener('resize',onResize);
  renderer.domElement.addEventListener('click',()=>{if(running&&!paused&&document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock();});
  document.addEventListener('pointerlockchange',()=>{$('start-hint').classList.toggle('hidden',document.pointerLockElement===renderer.domElement||!running||paused);});
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&running&&!paused){player.rotation.y-=e.movementX*.002*sensitivity;camera.rotation.x-=e.movementY*.002*sensitivity;camera.rotation.x=Math.max(-1.48,Math.min(1.48,camera.rotation.x));}});
  document.addEventListener('keydown',onKeyDown);document.addEventListener('keyup',e=>keys[e.code]=false);
  document.addEventListener('mousedown',e=>{if(e.button===0){mouseDown=true;if(running&&!paused){if(document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock();else if(!weapons[activeWeapon].auto)shoot();}}});document.addEventListener('mouseup',e=>{if(e.button===0)mouseDown=false;});
  $('pause-btn').onclick=pauseGame;animate();
}
function addBox(x,y,z,w,h,d,material,cast=true,receive=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y+h/2,z);m.castShadow=cast;m.receiveShadow=receive;scene.add(m);obstacles.push(m);return m;}
function createMap(){
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(150,150),mats.ground);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const road=new THREE.Mesh(new THREE.PlaneGeometry(20,150),mats.road);road.rotation.x=-Math.PI/2;road.position.y=.012;road.receiveShadow=true;scene.add(road);
  for(let z=-65;z<70;z+=12){const stripe=new THREE.Mesh(new THREE.PlaneGeometry(.22,5),mat(0xc7c2a8));stripe.rotation.x=-Math.PI/2;stripe.position.set(0,.025,z);scene.add(stripe);}
  // Modular urban blocks and enterable ground-floor structures.
  for(let side of [-1,1])for(let z=-48;z<=48;z+=24){
    const x=side*23, h=10+Math.random()*12, w=19+Math.random()*4, d=19;
    addBox(x,0,z,w,h,d,mat([0x747e7e,0x9b9b8c,0x596b70,0x81796e][Math.floor(Math.random()*4)]));
    for(let yy=2.5;yy<h-1;yy+=3)for(let xx=-w/2+2;xx<w/2-1;xx+=3.2){
      const win=new THREE.Mesh(new THREE.BoxGeometry(1.45,1.25,.08),mats.glass);win.position.set(x+xx,yy,z-d/2-.05);scene.add(win);
    }
    addBox(x,0,z+d/2+0.2,w*.45,3.1,.5,mats.dark);
  }
  // Side alleys, cover, desert perimeter and outpost.
  for(let i=0;i<22;i++){let x=(Math.random()-.5)*55,z=(Math.random()-.5)*100;if(Math.abs(x)<12)continue;addBox(x,0,z,1.4+Math.random()*2,1.1+Math.random()*1.2,1.4+Math.random()*2,i%3===0?mats.metal:mats.crate);}
  for(let i=0;i<8;i++){let x=(Math.random()-.5)*12,z=-35+i*9;addBox(x,0,z,2.5,1.1,1.2,mats.sand);}
  // military base fence, containers, watch post
  for(let x=-45;x<=45;x+=5){addBox(x,0,-61,.25,3,.25,mats.metal,false);const bar=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,5),mats.metal);bar.position.set(x,2.6,-61);scene.add(bar);}
  addBox(-34,0,-54,10,3,3,mat(0x596b58));addBox(34,0,-54,10,3,3,mat(0x596b58));
  addBox(43,0,-42,4,6,4,mats.dark);addBox(43,6,-42,6,.5,6,mats.metal);
  // Desert dunes at map edges.
  for(let i=0;i<30;i++){const x=(Math.random()-.5)*140,z=(Math.random()-.5)*140;if(Math.abs(x)<35&&Math.abs(z)<55)continue;const dune=new THREE.Mesh(new THREE.SphereGeometry(4+Math.random()*6,12,8),mats.sand);dune.scale.y=.35;dune.position.set(x,-1.4,z);dune.receiveShadow=true;scene.add(dune);}
  // Industrial lights
  for(const [x,z] of [[-11,-12],[11,14],[-11,40],[11,-40]]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,7,8),mats.metal);pole.position.set(x,3.5,z);scene.add(pole);const lamp=new THREE.PointLight(0xffd99b,1.2,16);lamp.position.set(x,7,z);scene.add(lamp);}
}
function createWeapon(){
  weaponGroup=new THREE.Group();camera.add(weaponGroup);weaponGroup.position.set(.34,-.32,-.62);weaponGroup.rotation.set(-.03,-.08,0);
  const w=weapons[activeWeapon];weaponMesh=new THREE.Group();weaponGroup.add(weaponMesh);
  const body=new THREE.Mesh(new THREE.BoxGeometry(.19,.17,.58),mat(w.color,.45,.55));body.position.set(0,0,-.08);weaponMesh.add(body);
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.04,.52,10),mats.dark);barrel.rotation.x=Math.PI/2;barrel.position.set(0,.025,-.55);weaponMesh.add(barrel);
  const grip=new THREE.Mesh(new THREE.BoxGeometry(.12,.22,.16),mat(0x20282c));grip.position.set(0,-.17,.03);grip.rotation.x=-.18;weaponMesh.add(grip);
  const sight=new THREE.Mesh(new THREE.BoxGeometry(.08,.07,.12),mats.metal);sight.position.set(0,.12,-.12);weaponMesh.add(sight);
  const mag=new THREE.Mesh(new THREE.BoxGeometry(.12,.25,.17),mat(0x292e30));mag.position.set(0,-.19,-.12);weaponMesh.add(mag);
  weaponGroup.userData.muzzle=new THREE.Vector3(0,.02,-.82);
}
function rebuildWeapon(){while(weaponGroup.children.length)weaponGroup.remove(weaponGroup.children[0]);createWeapon();updateWeaponUI();}
function makeEnemy(x,z,hp,speed){
  const g=new THREE.Group();g.position.set(x,0,z);g.userData={hp,maxHp:hp,speed,attack:0,stun:0,dead:false,phase:Math.random()*6};
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.72,1.05,.42),mats.enemy);torso.position.y=1.15;torso.castShadow=true;g.add(torso);
  const vest=new THREE.Mesh(new THREE.BoxGeometry(.76,.5,.45),mats.enemyDark);vest.position.set(0,1.22,-.01);g.add(vest);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),mat(0x9c806d));head.position.y=1.88;head.castShadow=true;g.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.29,12,8,0,Math.PI*2,0,Math.PI/2),mat(0x343d3b));helmet.position.y=2.02;g.add(helmet);
  for(let s of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.24,.72,.27),mats.enemyDark);leg.position.set(s*.2,.38,0);g.add(leg);const arm=new THREE.Mesh(new THREE.BoxGeometry(.2,.72,.23),mat(0x6d3933));arm.position.set(s*.48,1.22,-.02);g.add(arm);}
  const gun=new THREE.Mesh(new THREE.BoxGeometry(.13,.12,.62),mats.dark);gun.position.set(.34,1.05,-.35);g.add(gun);
  const bar=new THREE.Mesh(new THREE.PlaneGeometry(.9,.09),mat(0x24282a));bar.position.set(0,2.45,0);g.add(bar);const fill=new THREE.Mesh(new THREE.PlaneGeometry(.86,.05),mat(0xc7ff4a));fill.position.set(0,2.45,.005);g.add(fill);g.userData.hpFill=fill;
  scene.add(g);enemies.push(g);
}
function spawnWave(){
  const m=missions[Math.min(wave,missions.length-1)];$('mission-name').textContent=m.name;$('mission-objective').textContent=m.objective;$('wave').textContent=String(wave+1).padStart(2,'0');
  remainingToSpawn=m.count;spawnTimer=.1;missionKills=0;toast(`HOSTILE CONTACT — WAVE ${wave+1}`);
}
function spawnEnemy(){
  let a=Math.random()*Math.PI*2,r=27+Math.random()*22,x=player.position.x+Math.cos(a)*r,z=player.position.z+Math.sin(a)*r;
  x=Math.max(-46,Math.min(46,x));z=Math.max(-57,Math.min(57,z));
  const m=missions[Math.min(wave,missions.length-1)];makeEnemy(x,z,m.enemyHP,m.speed*(.85+Math.random()*.35));
}
function startGame(){
  $('main-menu').classList.add('hidden');$('weapon-screen').classList.add('hidden');$('settings-screen').classList.add('hidden');$('pause-screen').classList.add('hidden');$('gameover-screen').classList.add('hidden');$('hud').classList.remove('hidden');
  resetGame();running=true;paused=false;gameStarted=true;renderer.domElement.requestPointerLock?.();$('start-hint').classList.remove('hidden');spawnWave();
}
function resetGame(){
  enemies.forEach(e=>scene.remove(e));enemies=[];bullets.forEach(b=>scene.remove(b.mesh));bullets=[];effects.forEach(e=>{if(e.obj.parent)e.obj.parent.remove(e.obj);});effects=[];
  health=100;armor=75;kills=0;score=0;wave=0;activeWeapon=0;ammo=weapons.map(w=>w.mag);reserve=weapons.map(w=>w.reserve);player.position.set(0,0,18);player.rotation.set(0,0,0);camera.rotation.set(0,0,0);velocityY=0;reloading=false;updateHUD();rebuildWeapon();
}
function pauseGame(){if(!running||paused)return;paused=true;mouseDown=false;document.exitPointerLock?.();$('pause-screen').classList.remove('hidden');$('start-hint').classList.add('hidden');}
function resumeGame(){paused=false;$('pause-screen').classList.add('hidden');renderer.domElement.requestPointerLock?.();}
function endGame(win=false){running=false;paused=false;document.exitPointerLock?.();$('hud').classList.add('hidden');$('start-hint').classList.add('hidden');$('gameover-screen').classList.remove('hidden');$('result-title').innerHTML=win?'MISSION <span>COMPLETE</span>':'MISSION <span>FAILED</span>';$('result-copy').textContent=win?'All hostile forces neutralized. Excellent work, operative.':'You were lost in action. Regroup and redeploy.';$('final-kills').textContent=kills;$('final-score').textContent=score;localStorage.setItem('arshiya-best',Math.max(score,Number(localStorage.getItem('arshiya-best')||0)));}
function onKeyDown(e){
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys[e.code]=true;
  if(!running||paused)return;
  if(e.code==='Escape'){pauseGame();return;}if(e.code==='KeyR')reload();
  if(e.code==='Digit1')switchWeapon(0);if(e.code==='Digit2')switchWeapon(1);if(e.code==='Digit3')switchWeapon(2);if(e.code==='Digit4')switchWeapon(3);if(e.code==='Digit5')switchWeapon(4);if(e.code==='Digit6')switchWeapon(5);if(e.code==='Digit7')switchWeapon(6);
}
function switchWeapon(i){if(i<0||i>6||activeWeapon===i)return;activeWeapon=i;reloading=false;rebuildWeapon();toast(weapons[i].name);}
function reload(){const w=weapons[activeWeapon];if(reloading||ammo[activeWeapon]>=w.mag||reserve[activeWeapon]<=0)return;reloading=true;reloadTimer=w.reload;toast('RELOADING');}
function shoot(){
  const w=weapons[activeWeapon],now=performance.now();if(now-lastShot<w.rate||reloading)return;if(ammo[activeWeapon]<=0){reload();return;}lastShot=now;ammo[activeWeapon]--;weaponRecoil=.1;playShot(activeWeapon);
  const pellets=w.pellets||1;
  for(let i=0;i<pellets;i++){
    const dir=new THREE.Vector3(0,0,-1);dir.applyQuaternion(camera.quaternion);dir.x+=(Math.random()-.5)*w.spread;dir.y+=(Math.random()-.5)*w.spread;dir.z+=(Math.random()-.5)*w.spread;dir.normalize();
    raycaster.set(camera.getWorldPosition(new THREE.Vector3()),dir);raycaster.far=activeWeapon===6?85:activeWeapon===1?180:110;
    const hits=raycaster.intersectObjects([...enemies.filter(e=>!e.userData.dead),...obstacles],true);
    let target=null;if(hits.length){let obj=hits[0].object;while(obj&& !enemies.includes(obj))obj=obj.parent;if(obj&&enemies.includes(obj))target=obj;}
    if(activeWeapon===6){const origin=camera.getWorldPosition(new THREE.Vector3());const end=hits.length?hits[0].point:origin.clone().add(dir.multiplyScalar(65));const mesh=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),mat(0xff8a35,.4));mesh.position.copy(origin);scene.add(mesh);const line=new THREE.Mesh(new THREE.CylinderGeometry(.06,.1,1,8),mat(0xff8a35));line.position.copy(origin.clone().add(end).multiplyScalar(.5));line.scale.y=origin.distanceTo(end);line.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(origin).normalize());scene.add(line);effects.push({obj:mesh,time:1.2});effects.push({obj:line,time:.18});if(target)damageEnemy(target,w.damage);else if(hits.length)createImpact(hits[0].point);continue;}
    if(target)damageEnemy(target,w.damage);else if(hits.length)createImpact(hits[0].point);
  }
  updateWeaponUI();
}
function damageEnemy(e,dmg){if(e.userData.dead)return;e.userData.hp-=dmg;e.userData.stun=.18;e.userData.hpFill.scale.x=Math.max(.01,e.userData.hp/e.userData.maxHp);e.userData.hpFill.position.x=-(1-Math.max(.01,e.userData.hp/e.userData.maxHp))*.43;
  $('hit-marker').classList.add('show');setTimeout(()=>$('hit-marker').classList.remove('show'),90);
  if(e.userData.hp<=0){e.userData.dead=true;kills++;missionKills++;score+=100+Math.round(e.userData.maxHp);scene.remove(e);updateHUD();if(remainingToSpawn===0&&enemies.filter(x=>!x.userData.dead).length===0)completeWave();}
}
function createImpact(p){const s=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),mat(0xffd18a));s.position.copy(p);scene.add(s);effects.push({obj:s,time:.25});}
function createBurst(p){const g=new THREE.Group();for(let i=0;i<9;i++){const s=new THREE.Mesh(new THREE.SphereGeometry(.15+Math.random()*.2,7,6),mat(i%2?0xffa13b:0x4a4540));s.position.set((Math.random()-.5)*1.5,Math.random()*1.5,(Math.random()-.5)*1.5);g.add(s);}g.position.copy(p);scene.add(g);effects.push({obj:g,time:.45});}
function completeWave(){if(wave<missions.length-1){wave++;setTimeout(()=>{if(running)spawnWave();},2300);toast('AREA SECURED — NEXT WAVE INCOMING');}else{setTimeout(()=>endGame(true),700);}}
function enemyMuzzleFlash(enemy){
  const flash=new THREE.Mesh(
    new THREE.SphereGeometry(.13,8,6),
    new THREE.MeshBasicMaterial({color:0xffb34d})
  );
  flash.position.set(.34,1.05,-.72);
  enemy.add(flash);
  effects.push({obj:flash,time:.075,attached:true});
}
function playEnemyShot(){
  try{
    if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended')audioCtx.resume();
    const ctx=audioCtx,now=ctx.currentTime;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    osc.type='sawtooth';osc.frequency.setValueAtTime(175+Math.random()*65,now);
    osc.frequency.exponentialRampToValueAtTime(48,now+.11);
    filter.type='lowpass';filter.frequency.setValueAtTime(1200,now);
    gain.gain.setValueAtTime(masterVolume*.12,now);
    gain.gain.exponentialRampToValueAtTime(.001,now+.16);
    osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
    osc.start(now);osc.stop(now+.17);
  }catch{}
}
function enemyShoot(enemy,direction){
  enemyMuzzleFlash(enemy);playEnemyShot();
  const start=enemy.localToWorld(new THREE.Vector3(.34,1.05,-.72));
  const velocity=direction.clone().normalize().multiplyScalar(23);
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(.105,8,6),
    new THREE.MeshBasicMaterial({color:0xff633d}));
  mesh.position.copy(start);scene.add(mesh);
  const glow=new THREE.PointLight(0xff4b2b,1.3,3);mesh.add(glow);
  bullets.push({mesh,velocity,life:2.2,damage:8+Math.random()*5});
}
function updateEnemyBullets(dt){
  for(const b of bullets){
    const step=b.velocity.clone().multiplyScalar(dt);
    b.mesh.position.add(step);b.life-=dt;
    const distance=b.mesh.position.distanceTo(player.position.clone().add(new THREE.Vector3(0,1.1,0)));
    if(distance<.72){
      takeDamage(b.damage);b.life=0;
      createBurst(b.mesh.position);
    }
  }
  bullets=bullets.filter(b=>{
    if(b.life<=0){scene.remove(b.mesh);return false;}
    return true;
  });
}
function enemyAI(dt){
  for(const e of enemies){if(e.userData.dead)continue;const d=new THREE.Vector3().subVectors(player.position,e.position);const dist=d.length();e.userData.attack-=dt;e.userData.stun=Math.max(0,e.userData.stun-dt);e.rotation.y=Math.atan2(-d.x,-d.z);
    if(dist>8){d.y=0;d.normalize();if(e.userData.stun<=0)e.position.addScaledVector(d,e.userData.speed*dt);}
    if(dist<=34&&dist>7&&e.userData.attack<=0){
      e.userData.attack=1.05+Math.random()*.7;
      const target=player.position.clone().add(new THREE.Vector3(0,1.05,0));
      const aim=target.sub(e.position.clone().add(new THREE.Vector3(0,1.1,0)));
      aim.x+=(Math.random()-.5)*dist*.018;aim.y+=(Math.random()-.5)*dist*.012;
      enemyShoot(e,aim);
    }else if(dist<=7&&e.userData.attack<=0){
      e.userData.attack=1.25+Math.random()*.55;
      if(Math.random()<.58)takeDamage(7+Math.random()*7);
    }
  }
}
function takeDamage(d){if(damageCooldown>0)return;damageCooldown=.25;let absorbed=Math.min(armor,d*.65);armor-=absorbed;health-=d-absorbed;$('damage-flash').classList.add('show');setTimeout(()=>$('damage-flash').classList.remove('show'),130);updateHUD();if(health<=0){health=0;updateHUD();endGame(false);}}
function updatePlayer(dt){
  const forward=new THREE.Vector3(0,0,-1).applyQuaternion(player.quaternion);forward.y=0;forward.normalize();const right=new THREE.Vector3(1,0,0).applyQuaternion(player.quaternion);right.y=0;right.normalize();
  let move=new THREE.Vector3();if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq()>0)move.normalize();
  isSprinting=!!keys.ShiftLeft&&!keys.ControlLeft;isCrouching=!!keys.ControlLeft;const speed=isCrouching?3.1:isSprinting?10:6;
  player.position.addScaledVector(move,speed*dt);player.position.x=THREE.MathUtils.clamp(player.position.x,-52,52);player.position.z=THREE.MathUtils.clamp(player.position.z,-67,67);
  if(keys.Space&&onGround){velocityY=7;onGround=false;}velocityY-=19*dt;player.position.y+=velocityY*dt;if(player.position.y<0){player.position.y=0;velocityY=0;onGround=true;}
  const moving=move.lengthSq()>0;walkTime+=dt*(isSprinting?15:9);weaponGroup.position.y=-.32+(moving&&onGround?Math.sin(walkTime)*.012:0)-(isCrouching?.12:0);weaponGroup.position.x=.34+(moving?Math.cos(walkTime*.5)*.009:0);weaponRecoil=Math.max(0,weaponRecoil-dt*.8);weaponGroup.position.z=-.62+weaponRecoil*.5;weaponGroup.rotation.x=-.03-weaponRecoil*1.8;
  damageCooldown=Math.max(0,damageCooldown-dt);
  // Basic collision against building blocks.
  const p=player.position;for(const o of obstacles){const b=new THREE.Box3().setFromObject(o);if(p.x>b.min.x-.45&&p.x<b.max.x+.45&&p.z>b.min.z-.45&&p.z<b.max.z+.45&&p.y<b.max.y){const dx=Math.min(Math.abs(p.x-b.min.x),Math.abs(p.x-b.max.x)),dz=Math.min(Math.abs(p.z-b.min.z),Math.abs(p.z-b.max.z));if(dx<dz)p.x=p.x<b.getCenter(new THREE.Vector3()).x?b.min.x-.46:b.max.x+.46;else p.z=p.z<b.getCenter(new THREE.Vector3()).z?b.min.z-.46:b.max.z+.46;}}
}
function updateHUD(){$('health-num').textContent=Math.max(0,Math.round(health));$('armor-num').textContent=Math.max(0,Math.round(armor));$('health-bar').style.width=Math.max(0,health)+'%';$('armor-bar').style.width=Math.max(0,armor/100*100)+'%';$('kills').textContent=String(kills).padStart(2,'0');$('score').textContent=String(score).padStart(5,'0');}
function updateWeaponUI(){const w=weapons[activeWeapon];$('weapon-name').textContent=w.name;$('ammo').textContent=ammo[activeWeapon]??w.mag;$('reserve').textContent=reserve[activeWeapon]??w.reserve;}
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('show'),1500);}
function playShot(i){try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const ctx=audioCtx,osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;osc.type=i===6?'sawtooth':'triangle';osc.frequency.setValueAtTime(i===1?95:i===6?65:130+Math.random()*70,now);osc.frequency.exponentialRampToValueAtTime(35,now+.12);gain.gain.setValueAtTime(masterVolume*.18,now);gain.gain.exponentialRampToValueAtTime(.001,now+(i===1?.35:.14));osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+.36);}catch{}}
function drawMap(){const c=$('map-canvas'),ctx=c.getContext('2d');ctx.clearRect(0,0,160,160);ctx.fillStyle='#17242a';ctx.fillRect(0,0,160,160);ctx.strokeStyle='#53656a';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(80,0);ctx.lineTo(80,160);ctx.stroke();ctx.lineWidth=5;for(let y=12;y<160;y+=30){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(160,y);ctx.stroke();}ctx.fillStyle='#67787b';for(let x of [15,120])for(let y of [15,70,125])ctx.fillRect(x,y,25,22);const px=80+player.position.x*1.1,py=80+player.position.z*1.1;ctx.save();ctx.translate(px,py);ctx.rotate(-player.rotation.y);ctx.fillStyle='#c7ff4a';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.fill();ctx.restore();ctx.fillStyle='#ef594b';for(const e of enemies){if(e.userData.dead)continue;ctx.beginPath();ctx.arc(80+e.position.x*1.1,80+e.position.z*1.1,2.7,0,Math.PI*2);ctx.fill();}}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;if(running&&!paused){updatePlayer(dt);enemyAI(dt);updateEnemyBullets(dt);if(mouseDown&&weapons[activeWeapon].auto)shoot();if(reloading){reloadTimer-=dt;if(reloadTimer<=0){const w=weapons[activeWeapon],need=w.mag-ammo[activeWeapon],take=Math.min(need,reserve[activeWeapon]);ammo[activeWeapon]+=take;reserve[activeWeapon]-=take;reloading=false;updateWeaponUI();}}if(remainingToSpawn>0){spawnTimer-=dt;if(spawnTimer<=0){spawnEnemy();remainingToSpawn--;spawnTimer=.8+Math.random()*.55;}}for(const e of effects){e.time-=dt;if(!e.attached&&e.obj.position.y<.1)e.obj.position.y+=dt*1.2;}effects=effects.filter(e=>{if(e.time<=0){if(e.obj.parent)e.obj.parent.remove(e.obj);return false;}return true;});drawMap();}renderer.render(scene,camera);}
function onResize(){if(!camera)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function initUI(){
  $('play-btn').onclick=startGame;$('weapons-btn').onclick=()=>$('weapon-screen').classList.remove('hidden');$('settings-btn').onclick=()=>$('settings-screen').classList.remove('hidden');
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('.panel-screen').classList.add('hidden'));
  $('resume-btn').onclick=resumeGame;$('restart-btn').onclick=startGame;$('quit-btn').onclick=()=>{running=false;document.exitPointerLock?.();$('pause-screen').classList.add('hidden');$('hud').classList.add('hidden');$('main-menu').classList.remove('hidden');};
  $('again-btn').onclick=startGame;$('menu-btn').onclick=()=>{$('gameover-screen').classList.add('hidden');$('main-menu').classList.remove('hidden');};
  $('sensitivity').oninput=e=>{$('sens-value').textContent=Number(e.target.value).toFixed(1)+'×';sensitivity=Number(e.target.value);};
  $('volume').oninput=e=>{$('volume-value').textContent=Math.round(e.target.value*100)+'%';masterVolume=Number(e.target.value);};
  $('quality').onchange=e=>{quality=e.target.value;toast('QUALITY SET — APPLIES ON RESTART');};
  $('weapon-list').innerHTML=weapons.map((w,i)=>`<button class="weapon-option ${i===0?'selected':''}" data-weapon="${i}"><div><b>${w.name}</b><br><small>${w.type} · DMG ${w.damage}</small></div><span>0${i+1}</span></button>`).join('');
  $('weapon-list').addEventListener('click',e=>{const b=e.target.closest('[data-weapon]');if(!b)return;document.querySelectorAll('.weapon-option').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');switchWeapon(Number(b.dataset.weapon));});
}
initUI();init();
