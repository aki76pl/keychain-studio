export const printerProfiles = {220:'K1C',260:'K2'}
export const nozzleSize = 0.4

export const eyePositions = {left:'Lewo',right:'Prawo',top:'Góra',none:'Brak'}
export const mounts = {outside:'Ucho okrągłe',oval:'Ucho owalne',tab:'Ucho prostokątne',inside:'Otwór w bazie'}

const legacyPalette = ['#94e7b8','#173e32','#f7d18a','#f8f5e9']

export function restorePalette(colors) {
  return colors.length === legacyPalette.length && colors.every((color, index)=>color.toLowerCase()===legacyPalette[index])
    ? [...defaults.colors]
    : colors
}

export const defaults = {
  name:'Maxi Expo', details:[], shape:'rounded', width:68, height:29, radius:7, auto:true, padding:5, base:3, scale:100,
  text:'MAXI EXPO', sub:'', font:'Arial Black', size:8, subsize:3.6, tracking:0.25, leading:1.6, align:'center',
  x:0, y:0, angle:0, textMode:'raised', relief:1.2, reverse:false, back:'', backSize:8, backTracking:0.1, backX:0, backY:0, backAngle:0, backDepth:0.4,
  icon:'none', placement:'left', iconSize:8, artMode:'raised', artRelief:1.2, logo:'', logoName:'', threshold:170, invert:false, customFont:'',
  eye:'left', mount:'outside', eyeX:0, eyeY:0, artX:0, artY:0, fitText:false, contour:'', contourName:'', contourMargin:1, textOutlineMargin:3, hole:4.5, wall:2.5, collar:false, frame:false, border:1.1, rim:0.6, bevel:0,
  colors:['#9bbef8','#20396b','#9a81df','#edf2ff'], layer:0.2, nozzle:nozzleSize, area:220,
}
export const shapes = {contour:'Obrys SVG',textOutline:'Obrys napisu',rounded:'Prostokąt',pill:'Kapsułka',ellipse:'Elipsa / koło',hex:'Sześciokąt',oct:'Ośmiokąt',tag:'Etykieta',shield:'Tarcza'}
export const fonts = [
  'Arial Black','Arial Rounded MT Bold','Helvetica Neue','Georgia','Courier New','Trebuchet MS','Verdana','Impact',
  'Arial','Arial Narrow','Avenir','Avenir Next','Avenir Next Condensed','Futura','Gill Sans','Tahoma','DIN Alternate','DIN Condensed',
  'American Typewriter','Baskerville','Bodoni 72','Didot','Hoefler Text','Times New Roman',
  'Apple Chancery','Bradley Hand','Brush Script MT','Chalkboard','Comic Sans MS','SignPainter','Snell Roundhand',
  'Andale Mono','Menlo','Monaco',
]
export const modes = {raised:'Wypukły', engraved:'Wklęsły', flush:'Na równo', cut:'Przelotowy'}
export const presets = [
  ['Minimalistyczny','Kapsułka z jednym napisem','pill',{shape:'pill',text:'HELLO',name:'Hello',colors:['#a9dbff','#142644','#efb17c','#fffbf1']}],
  ['Firmowy','Dwie linie i gładka wkładka','rounded',{text:'MAXI EXPO',sub:'MAXIEXPO.PL',name:'Maxi Expo',textMode:'flush',width:72,height:32}],
  ['Dwustronny','Oznaczenia na obu stronach','tag',{shape:'tag',text:'KLUCZE',name:'Klucze',reverse:true,back:'ZWROT 01',base:3.6,textMode:'flush',colors:['#eab686','#402b26','#fada99','#faf5eb']}],
  ['Wzmocniony','Grubsza baza, oczko i ramka','hex',{shape:'hex',text:'GARAGE',name:'Garage',base:4,wall:3.4,collar:true,frame:true,colors:['#e6c775','#312912','#845521','#f8f5e9']}],
  ['Z ikoną','Elipsa z łapką','ellipse',{shape:'ellipse',text:'LUNA',name:'Luna',icon:'paw',width:56,height:34,iconSize:9,colors:['#cbb7f1','#342356','#f2bfa2','#fbf7ed']}],
]
export const palette = ['#252a2a','#f6f4e9','#94e7b8','#f1bf72','#f29456','#233e6b','#b4a1ee','#d95a61']
export const icons = {
  heart:['Serce','M12 21C9 18 2 13 2 8a5.4 5.4 0 0 1 10-3 5.4 5.4 0 0 1 10 3c0 5-7 10-10 13Z'],
  star:['Gwiazda','M12 1l3.3 7 7.7 1-5.5 5.5 1.2 7.7-6.7-3.6-6.7 3.6 1.2-7.7L1 9l7.7-1Z'],
  paw:['Łapka','M5 20c-2-2 0-5 3-7s5-2 8 0 5 5 3 7c-1.5 2-4 1-7 .5-3 .5-5.5 1.5-7-.5ZM4 6a2.4 3.2 0 1 0 0 6.4A2.4 3.2 0 1 0 4 6Zm5-4a2.2 3.3 0 1 0 0 6.6A2.2 3.3 0 1 0 9 2Zm6 0a2.2 3.3 0 1 0 0 6.6A2.2 3.3 0 1 0 15 2Zm5 4a2.4 3.2 0 1 0 0 6.4A2.4 3.2 0 1 0 20 6Z'],
  home:['Dom','M1 11 12 2l11 9-3 1v10h-6v-7h-4v7H4V12Z'],
  key:['Klucz','M8 2a7 7 0 0 1 6.8 8.5L23 19v3h-4v-3h-3v-3l-3.4-3.4A7 7 0 1 1 8 2Zm0 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z'],
  bolt:['Piorun','M13 1 3 14h8l-1 9L21 9h-8l2-8Z'],
  crown:['Korona','M1 5l6 5 5-8 5 8 6-5-3 16H4Z'],
  smile:['Uśmiech','M12 1a11 11 0 1 0 0 22 11 11 0 1 0 0-22ZM8 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 1 1 0-3Zm8 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 1 1 0-3Zm-9 6h10a5 5 0 0 1-10 0Z'],
  gear:['Koło zębate','M9 1h6l1 3 2 1 3-1 2 5-2 2v2l2 2-2 5-3-1-2 1-1 3H9l-1-3-2-1-3 1-2-5 2-2v-2L1 9l2-5 3 1 2-1Zm3 7a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z'],
  plane:['Samolot','M10 2h4v7l8 6v3l-8-3v4l3 2v2l-5-1-5 1v-2l3-2v-4l-8 3v-3l8-6Z'],
  note:['Nuta','M10 4 22 1v16a4.5 4.5 0 1 1-3-4V7l-6 2v11a4.5 4.5 0 1 1-3-4Z'],
  pin:['Pinezka','M12 1a8 8 0 0 1 8 8c0 5-8 14-8 14S4 14 4 9a8 8 0 0 1 8-8Zm0 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z'],
}
