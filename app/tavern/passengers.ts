import type {Style} from "../../packages/night-train-poker/src/strategy"
export const milestones = [1, 5, 14, 28, 52] as const
type Thread = [string,string,string,string]
type Chapter = [string,string,Thread,Thread]
export type Passenger = {
  name:string;job:string;bio:string;read:string;style:Style;greeting:string;win:string;loss:string;goodbye:string;onShoves:string;keepsake:string;chapters:Chapter[]
}
// title | opening | question | reply | follow-up | reply | second branch...
function tales(lines:string) {
 const chapters = lines.trim().split('\n').map(row=>{
  const parts=row.trim().split('|')
  if(parts.length!==10) throw Error(parts[0]+' has an incomplete conversation')
  return [parts[0],parts[1],parts.slice(2,6),parts.slice(6,10)] as Chapter
 })
 if(chapters.length!==milestones.length)throw Error('Missing chapter')
 return chapters
}
export const passengers:Passenger[]=[
  {
    name: "Nettle Quick",
    job: "King’s poacher",
    bio: "The green cloak belongs to a royal forester. The forester got her wedding dress in exchange. Both consider it a fair trade.",
    greeting: "I’ve only got three arrows. Please don’t make me count the doors.",
    win: "There’s dinner sorted.",
    loss: "I should’ve shot the dealer. A look, I mean.",
    goodbye: "The woods are opening up. Best go.",
    onShoves: "That’s a lot of noise for someone trying to sneak past me.",
    keepsake: "A green feather that points towards home.",
    read: "Bold in position. Big opening bets, audacious bluffs, very little patience for slow play.",
    style: { caution: -.025, aggression: .68, bluff: .24, sizing: .83, trap: .04, recall: .86, challenge: 1.02, steal: .92 },
    chapters:tales("The wrong stag|I shot the king last week. He took it well.|How is he alive?|He was a stag at the time. A very small one. I clipped his hat.|A stag in a hat?|He insisted on keeping one thing that said royalty. My advice would’ve been the trousers.|What did he say?|“Young lady, do you have a licence?” Then he ate it.|Did he pay for it?|In acorns. Six months’ wages if the exchange ever picks up.\nStolen tools|The tax men took my bow. I took their bridge.|How do you steal a bridge?|You move the sign. Three carts went straight into the reed beds.|Anybody hurt?|A turnip or two. They had it coming.|Why take the bow?|Apparently an arrow through a tax notice counts as a written objection.|Is that bad?|Three gold filing fee. Per arrow.\nA second moon|You can see the missing village from a tree above the ford.|Where do I look?|Down. The reflection has a baker, a mill and twelve chimneys. This bank has mud.|Can they see us?|A lad waved. I waved back. He dropped his pie.|Have you been down there?|Threw a rope in. It came back tied to a bedpost.|Whose bed?|My old one. I grew up across that bridge.\nA message|I’ve been shooting letters into the river.|Any replies?|A whole bundle. Mum still asks if I’m eating properly.|What did you say?|I shot her a duck. Not my finest bit of correspondence.|Why not swim?|You hit riverbed. I’ve the bruises to prove it.|What gets through?|Things given freely. Works better if they’ve a name attached.\nLast arrow|I know how to bring the two banks together. I just need a volunteer.|I’ll help.|Good. Hold this end of the string and think of the first place you ever slept soundly.|What about you?|I’m thinking of a little bed with a rope tied round it.|What if the string breaks?|Then I’ll buy more string. I spent years making this into a grand thing.|And now?|Now I’d just like to go home and be told I need a haircut."),
  },
  {
    name: "Borin Deepcup",
    job: "Dwarven surveyor",
    bio: "Borin has measured every tunnel beneath Mirewick, including one which is exactly three feet longer on Fridays. He carries a tiny folding stool for disputes.",
    greeting: "Mind the beard. Took a whole summer to get the candlewax out.",
    win: "A sound investment.",
    loss: "That’ll go in the expense book.",
    goodbye: "Early shift. Mind the loose flagstone.",
    onShoves: "You’ve struck that seam often enough. I’ll take a sample.",
    keepsake: "A brass level with two bubbles, one for each bank.",
    read: "Calls with unlikely draws. Seldom bluffs. A big raise from Borin usually means trouble.",
    style: { caution: -.095, aggression: .12, bluff: .015, sizing: .88, trap: .32, recall: .95, challenge: 1.15, steal: .18 },
    chapters:tales("The spare helmet|The horns unscrew. One’s for salt, one’s for pepper.|What’s under the nose guard?|A tiny spoon. You never know when you’ll come upon a soup.|Does that happen often?|Twice in forty years. Both times I was ready.|Is that regulation?|Regulation says “provide for a long siege.” There’s a lot of room in that sentence.|What do the others carry?|Porridge mostly. My brother’s got a small but thriving pickle business.\nDepth charge|The guild owes me a week’s pay for falling down a shaft.|A whole week?|It was a very good shaft. They gave it an award.|Did you hit the bottom?|No. Came out a well on a Thursday. Left on a Thursday too, but an earlier one.|What did you see?|A seam of daylight. Finest quality. Warm as a loaf.|Can I mine that?|Course. Just don’t sell it outside during the day.\nUnder the inn|There’s a door beneath this very table, painted on the wrong side.|How do we get in?|Take a rubbing. Fold it into a key. Haven’t got the paper myself.|Will a receipt do?|Long as it’s paid. That rules out most folk in here.|What’s behind it?|I heard the old village bell down there. Rang thirteen times.|A broken clock?|No. Me fingers ran out and I had to borrow three. I’m quite certain.\nThe foundation|We found a crown in the foundations. Looked like a gear with opinions.|Was it gold?|Brass. Bent in one place. Same as the sign over the door.|What did you do?|Straightened it. The river promptly went over the bridge instead of under it.|Who made it?|My father. There’s a mark on the inside. A little spoon.|Family crest?|Soup stain, actually. Very distinctive.\nOne honest bend|Took a hammer to the crown again this morning.|Did it work?|One bend, one bell, one bloody great bridge where yesterday there was a trout.|Did anybody cross?|My dad. Called me an idiot, then asked if I’d had breakfast.|Will it hold?|Long as nobody fixes it. I’ve put up a sign.|What does it say?|“Structurally unsound. By order of the Guild.” Finest bit of work I’ve done."),
  },
  {
    name: "Zahra Vale",
    job: "Apothecary",
    bio: "Her remedies come in delicate cut-glass flasks with unusually frank labels. The little purple one reads “You’ll regret it, but briefly.”",
    greeting: "You look pale. Would you like to be another colour?",
    win: "Just the dose I needed.",
    loss: "A bitter little mouthful.",
    goodbye: "The cauldron’s whistling for me.",
    onShoves: "Another whole bottle? I’ll read the ingredients myself.",
    keepsake: "A stoppered vial of tomorrow morning’s rain.",
    read: "Selective before the flop. Small probes, quick folds under pressure and disciplined value bets.",
    style: { caution: .085, aggression: .5, bluff: .045, sizing: .42, trap: .12, recall: .96, challenge: .72, steal: .54 },
    chapters:tales("Free samples|Would you care to try my potion of invisibility?|Will it work?|Absolutely. Watch. There goes the bottle.|I can still see you.|You didn’t ask for a potion of invisible people. That’s a different shelf.|What’s the catch?|I’ve put it down somewhere.|How will you find it?|Bare feet. Always works at three in the morning.\nThe right price|I buy memories by the ounce. Only the ones people can spare.|What’s the going rate?|First kiss, two gold. Last embarrassing thing you said, a copper a dozen.|Why so cheap?|Everyone’s selling. I’ve a cellar full of “you too” said to waiters.|May I buy one?|Try this. A summer afternoon picking pears with someone’s grandmother.|Whose grandmother?|Mine. Keep that bit to yourself.\nA cure for water|I need one drop of river, drawn from the bottom up.|That sounds easy.|The bottom below the reflection, dear. Bring a very long spoon.|Does Borin have one?|Borin has every spoon but the one you want. It’s his curse.|Who’s ill?|The river. It’s holding its breath and the village is caught beneath it.|Why would it do that?|Someone promised it a secret and never finished the sentence.\nThe half-secret|The river keeps whispering “I love…” against the mill wheel.|Who was speaking?|A very young woman on the eve of a very foolish wedding.|Was it you?|I was younger. And I thought a river would be discreet.|Can we finish it for you?|You might name a man. My trouble was that I meant a place.|Which place?|A crooked little inn where nobody ever asked me to be a lady.\nThe antidote|I told the river. It let out a sigh that sank two fishing boats.|Did you save the fishermen?|They walked home across the new bridge, very wet and rather cross.|And you?|I think I’ll take a room here. Somewhere above the flood line.|What will you sell now?|A cure for homesickness. One drop behind the ear.|What’s in it?|Rain from wherever you last called home. Don’t waste it."),
  },
  {
    name: "Pip Fanfare",
    job: "Royal herald",
    bio: "Pip once announced his own arrest to a crowd of eight thousand. They demanded an encore. The magistrate obliged.",
    greeting: "Hear ye, hear ye! Or don’t. I’m technically on my break.",
    win: "By decree, mine.",
    loss: "Expunge that from the minutes.",
    goodbye: "I’m due on a balcony.",
    onShoves: "If you keep announcing a full purse, someone will ask to see inside.",
    keepsake: "An unsigned proclamation declaring you a person of some consequence.",
    read: "Finds cheap flops, makes frequent small bets and will happily steal a pot on the button.",
    style: { caution: -.065, aggression: .58, bluff: .28, sizing: .36, trap: .15, recall: .89, challenge: .93, steal: 1.20 },
    chapters:tales("Public office|I’ve lost my inside voice. Terrible business.|Where did you last use it?|In a cupboard, reporting a conspiracy to a broom.|What did the broom say?|Nothing. Excellent security clearance, that broom.|Why whisper in a cupboard?|I was practising a royal secret. You have to get the emphasis right.|What secret?|I’ll tell you when I’ve found my inside voice.\nA vacant throne|His Majesty’s gone off to be a stag again.|Who’s in charge?|The hat. I read the orders, it sits there looking decisive.|Any good laws?|We’ve abolished the tax on soup. The hat’s polling very well in the mines.|Can I meet the hat?|You may apply for an audience. Do bring a head.|My own?|Preferably. We’ve had to specify.\nThe missing line|The proclamation about the bridge is missing its last line.|What’s left?|“Let no soul pass the river until…” Then a neat little bite mark.|A mouse?|Goblin. Spot of mustard, which is how you tell.|When was it written?|The night the two villages quarrelled about who owned the bell.|Who won?|Neither. The bell went straight down the middle.\nHearsay|I’ve found a copy of the lost line on the back of a menu.|Read it.|“…until each bank has heard the other.” Would you believe it? A listening exercise.|How do you do that?|I’ve been a herald for thirty years. You’re asking entirely the wrong man.|What was on the menu?|Eel pie. One slice left, with postage to the other bank included.|Did you order it?|I sent it to my sister. She always has the corner with the burnt crust.\nAn announcement|For the first time in my career I’ve been asked to say nothing.|How’s it going?|…|Very good.|THANK YOU. Oh, bother.|What can you hear?|Someone across the river calling me by my proper name.|Which is?|Pip. Everyone thinks it’s short for something. That’s the secret."),
  },
  {
    name: "Grub Halfpenny",
    job: "Goblin toll keeper",
    bio: "Grub took the toll road apart and sold it by the yard. He still turns up for work every morning, in case somebody wants a refund.",
    greeting: "You owe me a gold piece. For what? Lovely question. Two gold pieces now.",
    win: "Grub accepts your apology.",
    loss: "Bad cards. Very poor little rectangles.",
    goodbye: "Got a bridge to mind. If I can find it.",
    onShoves: "Whole bag again? Grub knows that trick. Grub invented that trick.",
    keepsake: "The very first halfpenny collected on a bridge that no longer exists.",
    read: "Likes to reraise and push short stacks. Plays fewer starting hands than his table talk suggests.",
    style: { caution: .05, aggression: .86, bluff: .09, sizing: 1.12, trap: .01, recall: .83, challenge: .89, steal: .81 },
    chapters:tales("A fair toll|One gold to cross the bridge. Two if you want to come back dry.|Where’s the bridge?|Gone. That’s how you know the toll’s working. No traffic at all.|I’d like a refund.|Right you are. One refund, coming up. Processing fee’s a gold piece.|Why are you charging me?|You’re thinking of crossing. That’s a reservation.|What if I stop thinking?|Then you’re management. Welcome aboard.\nA proper uniform|Found a knight’s boot in the river. I’m halfway to a promotion.|Does it fit?|Both feet, if I stand very still.|How do you patrol?|Downhill, mostly.|What’s your job now?|Keeper of the Left Bank. They offered me the right one but it had a dog.|Scared of dogs?|Other way round. Lovely little chap. Couldn’t bear to upset him.\nThe royal lunch|A herald’s been asking about a piece of paper I ate.|Why eat a proclamation?|Said “for immediate consumption.” Couldn’t have been clearer.|Did it taste good?|Too much authority. Needed mustard.|What did it say?|Something about both banks hearing each other. There was a recipe on the back.|What recipe?|Eel pie. That was the delicious bit.\nA small fortune|I kept every toll in this little box. Hear it rattle?|There’s only one coin.|Yes. Goblins coming one way pay me. Folks going home get it back.|That’s a terrible business.|It’s a very good bridge.|Why keep the last one?|Last fella through said he’d come back when the bell rang thirteen.|Who was he?|Little boy with a pie. Been standing here a long time for a little boy.\nThe return fare|Boy came back. Asked if I’d kept his change.|Had you?|Course. Even polished it. He gave me the corner of his pie.|How was it?|Burnt. Best thing I’ve ever eaten.|What’s in the box now?|Half a penny. He broke it in two so we’d both have a ticket.|Can I cross?|You’ve already paid. First time you sat down, remember?"),
  },
  {
    name: "Maud Thistledown",
    job: "Weather witch",
    bio: "Maud teaches practical meteorology to apprentice wizards. Three of her pupils are now clouds, though one is doing it for extra credit.",
    greeting: "Sit down, dear. The chair’s quite finished being a frog.",
    win: "As forecast.",
    loss: "Patchy luck with a chance of sulking.",
    goodbye: "I’ve left a thunderstorm on low.",
    onShoves: "I know a summer squall when I see one. Pass the pot.",
    keepsake: "A tiny cloud folded into a handkerchief.",
    read: "Folds marginal hands. Often checks a monster twice, then asks for nearly the whole pot.",
    style: { caution: .095, aggression: .34, bluff: .025, sizing: .98, trap: .78, recall: .97, challenge: .66, steal: .31 },
    chapters:tales("Local forecast|It’ll rain in here in about half a minute.|How do you know?|There’s a damp little cloud hiding in the rafters.|Can you move it?|It’s my nephew. He’s shy in company.|Should I fetch a bucket?|A saucer would do. He’s only a first-year.|What do they teach him?|Drizzle, fog, and how to look ominous over a picnic.\nThe examination|The final exam is to make it snow on one specific person.|Who volunteers?|Nobody. That’s the tricky part.|Who did you pick?|A tax collector. I passed with honours and a small fine.|What if you miss?|Then the whole village gets a holiday.|Has that happened?|Every year since I started marking the papers.\nThe thirteenth bell|There used to be a whole extra hour between midnight and one.|Where did it go?|Into the river. Someone tied it to a bell and dropped it off the bridge.|Can we fish it out?|With a line exactly an hour long. Start knitting.|What was the hour for?|Getting home safely. Nobody could be late in that hour.|Who made it?|My sister. She was always missing the last ferry.\nA borrowed storm|I lent the ferryman a gale and he brought it back in a bottle.|Was it damaged?|Just a little hoarse. Spent a week howling round the headland.|Can I hear it?|Put your ear to the cork. Mind your eyebrows.|Why did he need it?|To blow the hour back upstream before the bells.|Did he succeed?|It’s ten to yesterday. What do you think?\nA clear night|Look through the window. Both villages have lit their lamps.|Where’s the extra hour?|Safe in the gap between the last hand and the next.|How long will it last?|As long as you like, dear. Take your time.|And your nephew?|Graduated. He’s the silver lining over the castle.|Are you proud?|Ridiculously. I’ve had his first puddle framed."),
  },
  {
    name: "Orrin Blue",
    job: "Knight of the ford",
    bio: "An impeccable knight with an impeccable horse. The horse holds the title to the land. Orrin is named as a dependent.",
    greeting: "I’m permitted one vice. I chose cards. The horse chose turnips.",
    win: "Honourably acquired.",
    loss: "I’ll have to tell the horse.",
    goodbye: "Duty calls. Rather loudly.",
    onShoves: "A charge is less effective when you sound the trumpet every time.",
    keepsake: "A blue ribbon awarded for outstanding conduct in a flood.",
    read: "Pays to see the river, often checks for a trap and prefers modest bets even with a strong hand.",
    style: { caution: -.075, aggression: .23, bluff: .055, sizing: .48, trap: .65, recall: .94, challenge: 1.05, steal: .28 },
    chapters:tales("A noble steed|My horse has been summoned for jury duty.|What’s the charge?|No charge. She’s a respected landowner.|What do you own?|Half a saddle. We’re working on the rest.|Will she go?|She’s already there. They supplied a trough and a clerk.|How will she vote?|One stamp for guilty, two for innocent. Pray nobody brings in a fly.\nA lost boot|There’s a goblin down by the river wearing my left boot.|Ask for it back.|I tried. He saluted and called me Father.|Are you related?|Only by marriage. It’s a complicated boot.|How did you lose it?|I stepped into a puddle and it kept going.|What was at the bottom?|My own footprint, facing the wrong way.\nStanding orders|I’ve been told to guard both ends of a missing bridge.|How?|I stand in the middle and look terribly official.|Does it work?|Nobody’s stolen the rest of it.|Who gave the order?|The royal hat. The herald assures me it’s perfectly binding.|Do you trust him?|Absolutely. The hat less so.\nThe night watch|A light came up beneath the water. A boy carrying a pie.|Did you help him?|I held out my sword, hilt first. He took it for a handrail.|Did he get across?|In little steps. I’ve never held anything so still.|Weren’t you frightened?|I was. My horse laid her head on my shoulder.|That’s sweet.|It also stopped me falling in. She’s very practical.\nA new order|The horse has appointed Grub to the Order of the Ford.|For bravery?|For staying at his post when the post itself had gone.|And the boot?|Part of the uniform now. I’ve ordered a matching one.|What about you?|I’ve been promoted to chief keeper of turnips.|Congratulations.|Thank you. It comes with the other half of the saddle."),
  },
  {
    name: "Rattle Keel",
    job: "Undead ferryman",
    bio: "He takes one passenger and one secret at a time. Nobody knows who ferries him back, least of all Rattle.",
    greeting: "Have we met? I’m terrible with faces since I misplaced mine.",
    win: "That’ll cover the boat.",
    loss: "Well, I’ve lost worse.",
    goodbye: "Tide’s coming in through my boots.",
    onShoves: "I buried a fortune once. You seem keen to do it every hand.",
    keepsake: "A ferry token with a little square hole for a very small finger.",
    read: "Plays wide and makes oversized bluffs. Hard to shake off a draw, even out of position.",
    style: { caution: -.11, aggression: .52, bluff: .31, sizing: 1.03, trap: .08, recall: .80, challenge: 1.22, steal: 1.06 },
    chapters:tales("Passage|One gold for the crossing, and a secret for the trip back.|Why a secret?|Otherwise it’s just me and the sound of my knees.|What’s the best one?|A king once told me where he hid his crown. I forgot to ask which king.|Do you take luggage?|One bag. Two if you’re in them.|Is that a joke?|It’s the tariff.\nDry bones|I used to be a dreadful swimmer.|And now?|Now I’m a very good walker. I know every rock in this river.|Found anything good?|A left boot. Put it somewhere safe. Can’t remember where.|Why wear a hat?|Gives the gulls somewhere to land.|How thoughtful.|They were dropping things through the top of my head.\nThe last fare|My last passenger was an hour late. I sailed anyway.|Who was it?|A witch with a parcel tied in blue string. The parcel was ticking.|A bomb?|Worse. An appointment.|Why leave without her?|I was alive then. In a hurry to get home.|Did you make it?|Just the boat did. She waited for me all the same.\nHeadwind|Maud gave me a bottle of wind. Said to use it sparingly.|How much did you use?|All of it. Sparingly is a very small village just up the river.|What happened there?|Every hat in town moved one head to the left.|Did you find the bell?|Caught it on the anchor. For a whole hour I had a pulse.|How did that feel?|Loud. I’d forgotten how much noise it makes to be alive.\nA free crossing|I made the last trip with a witch beside me.|Was she late?|For once we both were. We had that extra hour to spend.|What did you do?|Nothing much. She held my hand. Had to put it back on afterwards.|What about the fare?|She told me her secret. I’ll give you mine for free.|Go on.|I’ve known how to get home for years. I just like the company."),
  },
  {
    name: "Vesper Flint",
    job: "Captain of the watch",
    bio: "Vesper has a glass eye for formal occasions and a second one for cheating at marbles. Tonight she’s wearing neither.",
    greeting: "Hands above the table. Especially you, Rattle.",
    win: "Evidence collected.",
    loss: "I’ll appeal.",
    goodbye: "End of shift. Try to behave.",
    onShoves: "Every time you empty that purse I make a mark. I’m running out of wall.",
    keepsake: "A retired watch badge with a dent shaped like a crown.",
    read: "Measured aggression. Tests weakness with medium bets, saves most bluffs for late position.",
    style: { caution: .022, aggression: .63, bluff: .125, sizing: .65, trap: .26, recall: .92, challenge: .98, steal: .72 },
    chapters:tales("The watch|I’m looking for a dangerous individual with a pointed hat.|That narrows it down.|It does in a village where everyone wears buckets on Thursdays.|Why buckets?|The weather school has its exams.|What did they do?|Stole thirteen minutes off the town clock.|Is that serious?|It was the last thirteen minutes of my shift.\nAn eyewitness|I’ve got an eye on everyone in this room.|How?|See that glass bead in the chandelier?|That’s your eye?|No. It’s a bead. You looked up and I saw your cards.|Lost the other one in battle?|Marbles. Very competitive round.|Did you win?|I took the championship and the opposing captain’s hat.\nThe missing crown|The king says his crown was stolen. The smith says he was commissioned to bend it.|Which is true?|Both. The king hired the smith, then the king became a stag.|Can a stag sign a contract?|With a very small hoofprint. It’s admissible.|What’s it worth?|As scrap, six gold. As a gear, two villages.|Why put it under an inn?|Because an inn is the only place both villages agreed to share.\nThe culprit|I’m ready to make an arrest. You’re my witness.|Who’s guilty?|I am. I rang the bell, cut the rope and watched it sink.|Why?|The two banks were going to war over it. I thought silence might help.|What did you hear?|Thirteen strokes and then the sound of people calling across the water.|Did they listen?|Eventually. I wish I’d waited a little longer.\nCase closed|They’ve put me in charge of the new bridge.|No punishment?|I have to sit in a booth with Grub for the next twenty years.|That seems harsh.|We’ve started playing marbles. He’s very good.|Where’s the crown now?|In the clockwork. There’s a copy on the inn sign, if you look up.|And the bell?|We ring it together. One end of the rope on either bank."),
  }
]
