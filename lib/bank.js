const RAW = `Cores|red,vermelho,🔴;blue,azul,🔵;yellow,amarelo,🟡;green,verde,🟢;orange,laranja,🟠;purple,roxo,🟣
Animais|dog,cachorro,🐶;cat,gato,🐱;bird,pássaro,🐦;fish,peixe,🐟;cow,vaca,🐮;horse,cavalo,🐴
Família|mom,mamãe,👩;dad,papai,👨;baby,bebê,👶;grandma,vovó,👵;grandpa,vovô,👴;family,família,👪
Números|one,um,1️⃣;two,dois,2️⃣;three,três,3️⃣;four,quatro,4️⃣;five,cinco,5️⃣;six,seis,6️⃣
Frutas|apple,maçã,🍎;banana,banana,🍌;grapes,uvas,🍇;strawberry,morango,🍓;watermelon,melancia,🍉;pear,pera,🍐
Corpo|eye,olho,👁️;ear,orelha,👂;nose,nariz,👃;mouth,boca,👄;hand,mão,✋;foot,pé,🦶
Brinquedos|ball,bola,⚽;car,carrinho,🚗;kite,pipa,🪁;teddy bear,ursinho,🧸;yo-yo,ioiô,🪀;puzzle,quebra-cabeça,🧩
Comida|bread,pão,🍞;milk,leite,🥛;egg,ovo,🥚;rice,arroz,🍚;cheese,queijo,🧀;water,água,💧
Clima|sun,sol,☀️;rain,chuva,🌧️;cloud,nuvem,☁️;snow,neve,❄️;wind,vento,💨;rainbow,arco-íris,🌈
Escola|book,livro,📖;pencil,lápis,✏️;school,escola,🏫;backpack,mochila,🎒;scissors,tesoura,✂️;crayon,giz de cera,🖍️
Casa|house,casa,🏠;door,porta,🚪;bed,cama,🛏️;chair,cadeira,🪑;window,janela,🪟;bathtub,banheira,🛁
Roupas|shirt,camiseta,👕;pants,calça,👖;shoes,tênis,👟;hat,chapéu,👒;dress,vestido,👗;socks,meias,🧦
Sentimentos|happy,feliz,😀;sad,triste,😢;angry,bravo,😠;tired,cansado,🥱;scared,com medo,😨;surprised,surpreso,😲
Ações|run,correr,🏃;swim,nadar,🏊;eat,comer,🍽️;sleep,dormir,🛌;dance,dançar,💃;read,ler,📚
Mar|sea,mar,🌊;starfish,estrela-do-mar,⭐;shark,tubarão,🦈;whale,baleia,🐳;crab,caranguejo,🦀;boat,barco,⛵
Transporte|bus,ônibus,🚌;train,trem,🚆;plane,avião,✈️;bike,bicicleta,🚲;ship,navio,🚢;truck,caminhão,🚚
Natureza|tree,árvore,🌳;flower,flor,🌸;leaf,folha,🍃;mountain,montanha,⛰️;moon,lua,🌙;sky,céu,🌌
Fazenda|chicken,galinha,🐔;pig,porco,🐷;sheep,ovelha,🐑;duck,pato,🦆;goat,cabra,🐐;tractor,trator,🚜
Selva|lion,leão,🦁;monkey,macaco,🐒;elephant,elefante,🐘;tiger,tigre,🐯;snake,cobra,🐍;giraffe,girafa,🦒
Formas|circle,círculo,⚪;square,quadrado,🟥;triangle,triângulo,🔺;star,estrela,⭐;heart,coração,❤️;diamond,losango,🔷
Cozinha|cup,xícara,☕;spoon,colher,🥄;fork,garfo,🍴;plate,prato,🍽️;cake,bolo,🎂;pizza,pizza,🍕
Esportes|soccer,futebol,⚽;basketball,basquete,🏀;tennis,tênis,🎾;skateboard,skate,🛹;medal,medalha,🏅;goal,gol,🥅
Música|music,música,🎵;guitar,violão,🎸;drum,tambor,🥁;piano,piano,🎹;trumpet,trompete,🎺;violin,violino,🎻
Profissões|doctor,médico,🧑‍⚕️;firefighter,bombeiro,🧑‍🚒;cook,cozinheiro,🧑‍🍳;farmer,fazendeiro,🧑‍🌾;pilot,piloto,🧑‍✈️;teacher,professor,🧑‍🏫
Lugares|park,parque,🛝;beach,praia,🏖️;hospital,hospital,🏥;store,loja,🏪;zoo,zoológico,🦓;city,cidade,🏙️
O dia|morning,manhã,🌅;night,noite,🌃;clock,relógio,🕐;today,hoje,📅;birthday,aniversário,🎉;week,semana,🗓️
Insetos|bee,abelha,🐝;butterfly,borboleta,🦋;ant,formiga,🐜;ladybug,joaninha,🐞;snail,caracol,🐌;spider,aranha,🕷️
Espaço|rocket,foguete,🚀;planet,planeta,🪐;star,estrela,🌟;astronaut,astronauta,🧑‍🚀;earth,Terra,🌍;alien,alienígena,👽
Festa|ice cream,sorvete,🍦;candy,bala,🍬;cookie,biscoito,🍪;balloon,balão,🎈;gift,presente,🎁;party,festa,🥳
Palavras mágicas|hello,olá,👋;thank you,obrigado,🙏;please,por favor,🥺;yes,sim,👍;no,não,👎;friend,amigo,🤝`;

export const BANK = RAW.split('\n').map((l) => {
  const [t, w] = l.split('|');
  return { t, w: w.split(';').map((x) => { const [en, pt, emoji] = x.split(','); return { en, pt, emoji }; }) };
});
export const themeOf = (d) => BANK[(d - 1) % 30];
export const TOTAL_DAYS = 300;
export const PHASES = [
  { n: 1, from: 1, to: 60, pt: 'Fase 1 · Primeiras palavras', en: 'single words and tiny 2-3 word chunks' },
  { n: 2, from: 61, to: 120, pt: 'Fase 2 · Frases curtinhas', en: 'short sentences like "I see a red ball", "I like apples"' },
  { n: 3, from: 121, to: 180, pt: 'Fase 3 · Pequenas conversas', en: 'simple questions and answers like "Can I have...?", "What is it? It is a..."' },
  { n: 4, from: 181, to: 240, pt: 'Fase 4 · Histórias', en: 'short stories, simple past ("I went", "I saw") and describing people and places' },
  { n: 5, from: 241, to: 300, pt: 'Fase 5 · Grande final', en: 'talking about plans, feelings and routines in 3-4 connected sentences; review of the whole program' },
];
export const phaseOf = (d) => PHASES.find((p) => d >= p.from && d <= p.to);
