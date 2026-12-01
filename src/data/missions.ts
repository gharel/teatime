/* ------------------------------------------------------------------
 * Missions : jeux de rôle avec Emma (apprentissage par la tâche).
 * Chaque mission place l’apprenant dans une situation réelle et fixe
 * 4 ou 5 objectifs ; un objectif est atteint quand une phrase de
 * l’apprenant correspond à l’un de ses motifs (expressions régulières,
 * testées en minuscules, ’ remplacé par ').
 * ------------------------------------------------------------------ */

import type { TopicQuestion, TutorTopic } from '../types';

export type Band = 'A' | 'B' | 'C';

export interface MissionGoal {
  id: string; // unique dans la mission
  label: string; // français, commence par un infinitif
  /** Sources de RegExp (minuscules) ; l’objectif est atteint dès qu’une correspond. */
  patterns: string[];
  /** Phrase anglaise qui atteint l’objectif (correspond à un motif). */
  example: string;
}

export interface Mission extends TutorTopic {
  role: string; // rôle d’Emma, en français
  topicEn: string; // description courte pour le LLM
  /** Accroche d’Emma dans son rôle, sans question (l’appli ajoute la première). */
  opening: Record<Band, string>;
  goals: MissionGoal[]; // 4 ou 5 objectifs
}

const q = (text: string, starters: string[], words: string[]): TopicQuestion => ({
  q: text,
  starters,
  words,
});

/* Briques communes aux motifs. */
const NUM = 'one|two|three|four|five|six|seven|eight|nine|ten|\\d+';
const DAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const FOOD =
  'steak|chicken|fish|salmon|cod|tuna|pasta|spaghetti|pizza|burger|salad|soup|lamb|beef|pork|duck|risotto|omelette|rice|chips|fries|vegetables|sandwich|lasagne|curry|main course|starter|dessert|pie|cheese|cake|ice cream|mushrooms?|prawns|seafood|dish of the day';

export const MISSIONS: Mission[] = [
  /* -------------------------------- HÔTEL -------------------------------- */
  {
    id: 'mission-hotel',
    title: 'À l’hôtel',
    icon: 'hotel',
    description: 'Vous arrivez à l’hôtel : donnez votre nom, la durée de votre séjour et posez vos questions à la réception.',
    scenario:
      'Role-play. You are Emma, a friendly receptionist at the Grand Hotel. The learner is a guest who has just arrived and wants to check in. Stay in role at all times, speak in short turns (one or two sentences) and ask only one question at a time. Help the learner to give their name, say how many nights they are staying, choose a type of room, ask about breakfast and ask for the wifi password. If the learner is stuck, rephrase more simply or offer two choices. Repeat important corrections naturally, without lecturing.',
    role: 'Réceptionniste',
    topicEn: 'checking in at a hotel reception (role-play: you are the receptionist)',
    opening: {
      A: 'Good evening. Welcome to the Grand Hotel.',
      B: 'Good evening, and welcome to the Grand Hotel. I will be happy to check you in.',
      C: 'Good evening, and welcome to the Grand Hotel. It will be a pleasure to see you settled in.',
    },
    goals: [
      {
        id: 'name',
        label: 'Donner votre nom',
        patterns: [
          '\\bmy name(?: is|\'s)\\b',
          '\\b(?:i am|i\'m) called\\b',
          '\\bcall me\\s+\\w+',
          '\\bunder\\s+(?:the name\\s+(?:of\\s+)?)?[a-z]+',
          '\\bin the name of\\b',
          '\\bthe name(?: is|\'s)\\b',
          '\\b(?:i am|i\'m|this is|it is|it\'s) (?:mr|mrs|ms|miss|dr)\\.?\\s+[a-z]+',
        ],
        example: 'My name is Sophie Martin and I have a reservation.',
      },
      {
        id: 'nights',
        label: 'Indiquer la durée du séjour',
        patterns: [
          `\\b(?:${NUM}|a|an)\\s+nights?\\b`,
          `\\b(?:for|about|around)\\s+(?:${NUM}|a few|a couple of)\\s+(?:days?|weeks?|nights?)\\b`,
          '\\bfor (?:a|the|one) (?:night|weekend|week|few days)\\b',
          `\\b(?:until|till)\\s+(?:${DAYS})\\b`,
          '\\bfrom\\s+\\w+\\s+(?:to|until|till)\\s+\\w+',
          `\\b(?:stay|staying|leave|leaving|check out|checking out)\\b.*\\b(?:on|until|till)\\s+(?:${DAYS})\\b`,
        ],
        example: 'I would like to stay for three nights.',
      },
      {
        id: 'room',
        label: 'Préciser le type de chambre',
        patterns: [
          '\\b(?:single|double|twin|triple|family|king|queen|standard|deluxe|superior)\\b',
          '\\b(?:suite|room with|room facing)\\b',
          '\\b(?:two|2) (?:single )?beds\\b',
          '\\b(?:sea|garden|city|street|mountain|pool|lake) view\\b',
          '\\bview of the\\b',
          '\\bwith (?:a |an )?(?:balcony|bath|bathtub|shower|view|terrace|kitchen)\\b',
          '\\b(?:quiet|non-smoking) room\\b',
        ],
        example: 'I would like a double room with a sea view.',
      },
      {
        id: 'breakfast',
        label: 'Demander l’heure du petit-déjeuner',
        patterns: [
          '\\bwhat time\\b.*\\bbreakfast\\b',
          '\\bbreakfast\\b.*\\b(?:time|served|start|starts|included|open|available|until)\\b',
          '\\bwhen (?:is|does|do|can)\\b.*\\bbreakfast\\b',
          '\\bis breakfast\\b',
          '\\bbreakfast time\\b',
          '\\bwhat time do you serve\\b',
        ],
        example: 'What time is breakfast served?',
      },
      {
        id: 'wifi',
        label: 'Demander le mot de passe du wifi',
        patterns: ['\\bwi[- ]?fi\\b', '\\bpassword\\b', '\\binternet\\b', '\\bwireless\\b'],
        example: 'Could I have the wifi password, please?',
      },
    ],
    questions: {
      A: [
        q('Good evening. What is your name, please?', ['My name is…', 'I have a reservation under…'], ['name = nom', 'reservation = réservation', 'please = s’il vous plaît']),
        q('How many nights do you want to stay?', ['I want to stay for…', 'We are staying for…'], ['night = nuit', 'to stay = séjourner', 'week = semaine']),
        q('What kind of room do you want? A single or a double?', ['I would like a…', 'A … room, please.'], ['single room = chambre simple', 'double room = chambre double', 'bed = lit']),
        q('Do you need help with your bags?', ['Yes, please…', 'No, thank you…'], ['bag = sac', 'suitcase = valise', 'lift = ascenseur']),
        q('Do you want to know about breakfast or the restaurant?', ['What time is…', 'Is breakfast…'], ['breakfast = petit-déjeuner', 'time = heure', 'included = compris']),
        q('Is there anything else you would like to know?', ['Is there…', 'Can I have…'], ['wifi = wifi', 'password = mot de passe', 'key = clé']),
      ],
      B: [
        q('Good evening, and welcome. Could I have your name, please?', ['My name is…', 'The reservation is under…'], ['reservation = réservation', 'under the name of = au nom de', 'to check in = s’enregistrer']),
        q('Yes, I can see your booking. How long will you be staying with us?', ['I will be staying for…', 'I am here until…'], ['to book = réserver', 'stay = séjour', 'to leave = partir']),
        q('What type of room did you reserve, and do you have a preference, for example a view of the sea or the garden?', ['I booked a…', 'I would like a room with…'], ['sea view = vue sur la mer', 'twin room = chambre à deux lits', 'balcony = balcon', 'quiet = calme']),
        q('Would you like a wake-up call tomorrow, or do you need help with your luggage?', ['Yes, could you…', 'I can manage, thank you…'], ['wake-up call = appel de réveil', 'luggage = bagages', 'porter = bagagiste']),
        q('Do you have any questions about our facilities, such as the restaurant or the gym?', ['Could you tell me…', 'I would like to know…'], ['facilities = équipements', 'breakfast = petit-déjeuner', 'to serve = servir', 'opening hours = horaires d’ouverture']),
        q('Is there anything else you would like to know about the hotel or the area?', ['Could you tell me…', 'Is it possible to…'], ['wifi = wifi', 'password = mot de passe', 'nearby = à proximité', 'map = plan']),
      ],
      C: [
        q('Good evening, and welcome to the Grand Hotel. May I take the name the reservation is under, please?', ['The reservation should be under…', 'It is booked in the name of…'], ['under the name of = au nom de', 'to confirm = confirmer', 'to hold a reservation = avoir une réservation']),
        q('Thank you. And how long will you be staying with us on this occasion?', ['I will be staying for…', 'I plan to leave on…'], ['occasion = occasion', 'to extend = prolonger', 'departure = départ']),
        q('Could you confirm the type of room you booked, and whether you have any particular requirements?', ['I reserved a…', 'I would prefer a room with…'], ['requirement = exigence', 'adjoining rooms = chambres communicantes', 'upper floor = étage élevé', 'suite = suite']),
        q('Our standard check-out is at eleven. Is there anything we can arrange for you, such as a late check-out or a taxi?', ['That would be very kind…', 'I will manage, but…'], ['late check-out = départ tardif', 'to arrange = organiser', 'to be much obliged = être très reconnaissant']),
        q('Would you like to enquire about any of our services, such as the breakfast arrangements, the spa or the business centre?', ['I would like to enquire about…', 'Could you let me know…'], ['to enquire = se renseigner', 'arrangements = dispositions', 'breakfast = petit-déjeuner', 'business centre = espace affaires']),
        q('Is there anything else you would like to know before I hand over your key card?', ['Before I go up, could you…', 'One last thing…'], ['key card = carte-clé', 'connection = connexion', 'password = mot de passe', 'guest = client']),
      ],
    },
  },

  /* ----------------------------- RESTAURANT ----------------------------- */
  {
    id: 'mission-restaurant',
    title: 'Au restaurant',
    icon: 'restaurant',
    description: 'Vous dînez au restaurant : demandez une table, commandez à boire et à manger, puis demandez l’addition.',
    scenario:
      'Role-play. You are Emma, a friendly waitress at a busy restaurant. The learner is a customer who has just walked in. Stay in role at all times, speak in short turns (one or two sentences) and ask only one question at a time. Help the learner to ask for a table, order a drink, ask a question about the menu, order a main dish and ask for the bill. If the learner is stuck, offer two choices (for example fish or chicken). Repeat important corrections naturally, without lecturing.',
    role: 'Serveuse',
    topicEn: 'ordering a meal at a restaurant (role-play: you are the waitress)',
    opening: {
      A: 'Good evening. Welcome to our restaurant.',
      B: 'Good evening, and welcome. We are quite busy tonight, but I will find you a good table.',
      C: 'Good evening, and welcome to the restaurant. It is a pleasure to have you with us this evening.',
    },
    goals: [
      {
        id: 'table',
        label: 'Demander une table pour votre groupe',
        patterns: [
          '\\btable (?:for|of)\\b',
          '\\ba table\\b',
          `\\b(?:${NUM})\\s+(?:people|persons|of us|guests|adults)\\b`,
          `\\bwe(?:'re| are) (?:${NUM}|a group)\\b`,
          '\\b(?:just|only) (?:me|one|two|us|myself)\\b',
          `\\bthere (?:are|will be|is) (?:${NUM})\\b`,
          '\\b(?:i have|i\'ve got|we have|we\'ve got|i made|we made) (?:a )?(?:reservation|booking|table)\\b',
          '\\b(?:party|group) of\\b',
          `\\bfor (?:${NUM})\\b(?!\\s+(?:nights?|days?|weeks?|minutes?|hours?))`,
        ],
        example: 'A table for two, please.',
      },
      {
        id: 'drink',
        label: 'Commander une boisson',
        patterns: [
          '\\b(?:glass|bottle|carafe|jug|pint|cup|pot) of\\b',
          '\\b(?:water|wine|beer|coffee|tea|juice|cola|coke|lemonade|cider|cocktail|soda|sparkling|champagne|whisky)\\b',
          '\\bsomething to drink\\b',
        ],
        example: 'Could I have a glass of red wine, please?',
      },
      {
        id: 'ask',
        label: 'Poser une question sur le menu',
        patterns: [
          '\\brecommend\\b',
          '\\bwhat(?:\'s| is| are) in (?:the|this|that|it|your)\\b',
          '\\bwhat(?:\'s| is) (?:the )?(?:special|speciality|specialty|dish of the day|soup of the day|house special|best)\\b',
          '\\bwhat(?:\'s| is) (?:today\'s|your) (?:special|speciality|specialty|soup|dessert)\\b',
          '\\bis (?:it|this|that|the [a-z ]+) (?:spicy|vegetarian|vegan|gluten[- ]free|fresh|homemade|hot|cold|big|large|sweet)\\b',
          '\\bdo you have (?:any |a |an |some )?(?:vegetarian|vegan|gluten|dessert|children|kids|specials?|menu)',
          '\\bwhat does [a-z ]+ (?:taste|come|have)\\b',
          '\\bwhat kind of\\b',
        ],
        example: 'What do you recommend?',
      },
      {
        id: 'order',
        label: 'Commander votre plat',
        patterns: [
          `\\b(?:i|we)(?:'ll| will|'d| would|'m going to| am going to)\\s+(?:like|have|take|order|try|go for)\\b.*\\b(?:${FOOD})\\b`,
          `\\b(?:could|can|may) (?:i|we) (?:have|get|order)\\b.*\\b(?:${FOOD})\\b`,
          `\\b(?:i|we) (?:want|choose|prefer|ordered)\\b.*\\b(?:${FOOD})\\b`,
          `\\b(?:the|a|an) (?:${FOOD})\\s*,?\\s*please\\b`,
        ],
        example: 'I would like the grilled salmon with rice, please.',
      },
      {
        id: 'bill',
        label: 'Demander l’addition',
        patterns: [
          '\\bthe (?:bill|check)\\b',
          '\\b(?:bill|check),? please\\b',
          '\\b(?:pay|paying)\\b',
          '\\bhow much (?:is|are|do we owe|do i owe|does it come to|is it|is that|is everything)\\b',
          '\\bsplit the (?:bill|check)\\b',
          '\\bseparate (?:bills|checks)\\b',
        ],
        example: 'Could we have the bill, please?',
      },
    ],
    questions: {
      A: [
        q('Good evening. How many people are in your group?', ['A table for…', 'We are…'], ['table = table', 'people = personnes', 'group = groupe']),
        q('What would you like to drink?', ['I would like…', 'Can I have a glass of…'], ['water = eau', 'wine = vin', 'juice = jus', 'glass = verre']),
        q('Do you have any questions about the menu?', ['What is in…', 'What do you recommend…'], ['menu = carte', 'dish = plat', 'to recommend = recommander']),
        q('Are you ready to order? What would you like to eat?', ['I would like the…', 'I will have the…'], ['fish = poisson', 'chicken = poulet', 'salad = salade', 'soup = soupe']),
        q('Would you like a dessert or a coffee?', ['Yes, I would like…', 'No, thank you…'], ['dessert = dessert', 'cake = gâteau', 'ice cream = glace', 'coffee = café']),
        q('Is there anything else you would like to know, or shall I bring the bill?', ['The bill, please…', 'Can I pay…'], ['bill = addition', 'to pay = payer', 'card = carte', 'cash = espèces']),
      ],
      B: [
        q('Good evening. Do you have a reservation, or would you like me to find you a table? How many of you are there?', ['A table for…', 'We have a reservation for…'], ['reservation = réservation', 'booking = réservation', 'party = groupe', 'terrace = terrasse']),
        q('Can I start you off with something to drink while you look at the menu?', ['I would like a glass of…', 'Could we have a bottle of…'], ['sparkling water = eau gazeuse', 'house wine = vin de la maison', 'still = plate', 'to share = partager']),
        q('Have you decided, or do you have any questions about the dishes?', ['What do you recommend?', 'What is in the…'], ['special = plat du jour', 'sauce = sauce', 'spicy = épicé', 'homemade = fait maison']),
        q('What would you like for your main course?', ['I will have the…', 'I would like the… with…'], ['main course = plat principal', 'grilled = grillé', 'side dish = accompagnement', 'well done = bien cuit']),
        q('Would you like to see the dessert menu, or can I get you anything else?', ['I would like to try…', 'Nothing else, thank you…'], ['dessert menu = carte des desserts', 'to try = goûter', 'to be full = n’avoir plus faim']),
        q('Is there anything else you would like to know, or are you ready for the bill?', ['Could we have the bill…', 'We would like to pay…'], ['bill = addition', 'to split = partager', 'service charge = service', 'tip = pourboire']),
      ],
      C: [
        q('Good evening, and welcome. Do you have a reservation, and how many will be dining with us this evening?', ['We have booked a table for…', 'We would like a table for…'], ['to dine = dîner', 'booking = réservation', 'quiet corner = coin tranquille', 'to be seated = être installé']),
        q('May I start you off with an aperitif or something from the wine list?', ['We would like to start with…', 'Could you suggest a…'], ['aperitif = apéritif', 'wine list = carte des vins', 'to suggest = suggérer', 'dry = sec']),
        q('Would you like a few more minutes with the menu, or do you have any questions about the preparation of the dishes?', ['Could you tell me what…', 'I wonder whether you could recommend…'], ['preparation = préparation', 'to be cooked in = être cuisiné avec', 'seasonal = de saison', 'to recommend = recommander']),
        q('What can I bring you for your main course, and how would you like it cooked?', ['I will go for the…', 'I would like the… medium, please'], ['rare = saignant', 'medium = à point', 'main course = plat principal', 'to go for = opter pour']),
        q('Would you care for a dessert, a digestif, or perhaps a coffee to finish?', ['I will not say no to…', 'I think we will pass on…'], ['digestif = digestif', 'to pass on = renoncer à', 'to finish = terminer', 'cheese board = plateau de fromages']),
        q('Was everything to your satisfaction? Is there anything else you would like to know, or shall I bring the bill?', ['Everything was delicious; could we…', 'Might we have the bill…'], ['to be to one’s satisfaction = donner satisfaction', 'bill = addition', 'to settle the bill = régler la note', 'receipt = reçu']),
      ],
    },
  },

  /* ------------------------------- PHARMACIE ------------------------------ */
  {
    id: 'mission-pharmacy',
    title: 'À la pharmacie',
    icon: 'pharmacy',
    description: 'Vous êtes souffrant : décrivez vos symptômes au pharmacien, répondez à ses questions et achetez un médicament.',
    scenario:
      'Role-play. You are Emma, a kind and professional pharmacist in a town pharmacy. The learner is a customer who feels unwell and wants advice and medicine. Stay in role at all times, speak in short turns (one or two sentences) and ask only one question at a time. Help the learner to describe their symptoms, say how long they have had them, mention allergies or medication, ask how to take the medicine and ask about the price. Never give real medical advice beyond very simple, safe suggestions (rest, water) and suggest seeing a doctor for anything serious. If the learner is stuck, offer simple choices. Repeat important corrections naturally, without lecturing.',
    role: 'Pharmacienne',
    topicEn: 'describing symptoms and buying medicine at a pharmacy (role-play: you are the pharmacist)',
    opening: {
      A: 'Good morning. Welcome to the pharmacy.',
      B: 'Good morning, and welcome to the pharmacy. I am here to help you.',
      C: 'Good morning, and welcome to the pharmacy. I will do my best to advise you.',
    },
    goals: [
      {
        id: 'symptoms',
        label: 'Décrire vos symptômes',
        patterns: [
          '\\b(?:headache|stomach ?ache|toothache|backache|earache|sore throat|sore eyes|cough|coughing|fever|temperature|runny nose|blocked nose|stuffy nose|rash|nausea|migraine|sneezing|dizzy|diarrh?oea|diarrhea|cramps?|itchy|itching|heartburn|hay fever|insect bite|sunburn|sunburnt|constipation|indigestion)\\b',
          '\\b(?:have|got|caught) (?:a |the )?(?:bad |terrible |nasty )?(?:cold|flu|fever|cough|rash|bite|burn|infection)\\b',
          '\\bmy [a-z]+(?: [a-z]+)? (?:hurts?|is sore|is aching|aches|is swollen|is itchy|is burning)\\b',
          '\\bi(?: feel|\'m feeling| am feeling) (?:really |very )?(?:sick|ill|unwell|dizzy|terrible|awful|weak|feverish|nauseous)\\b',
          '\\bi(?:\'m| am) (?:sick|ill|unwell|feverish|nauseous)\\b',
          '\\b(?:it|that|this) hurts\\b',
          '\\bpain\\b',
          '\\bsore\\b',
          '\\b(?:i can\'t|i cannot) (?:sleep|breathe|swallow|stop coughing)\\b',
        ],
        example: 'I have a sore throat and a cough.',
      },
      {
        id: 'duration',
        label: 'Dire depuis quand vous êtes malade',
        patterns: [
          '\\bsince\\s+\\w+',
          `\\bfor\\s+(?:a|an|${NUM}|several|a few|about|almost)\\s+(?:\\w+\\s+)?(?:days?|weeks?|hours?|months?|nights?|mornings?)\\b`,
          `\\b(?:${NUM}|a few|several|a couple of)\\s+(?:days?|weeks?|hours?|months?)\\s+ago\\b`,
          '\\b(?:yesterday|this morning|last night|last week|last weekend|the day before yesterday)\\b',
          `\\bon (?:${DAYS})\\b`,
          '\\b(?:started|began)\\b',
        ],
        example: 'It started three days ago.',
      },
      {
        id: 'allergy',
        label: 'Parler de vos allergies ou de vos médicaments',
        patterns: [
          '\\ballerg(?:y|ic|ies)\\b',
          '\\bi (?:take|am taking|\'m taking|have been taking|\'ve been taking|am on|\'m on)\\b',
          '\\b(?:no|any|other) (?:allergies|medication|medicine)\\b',
          '\\bnot taking\\b',
          '\\b(?:don\'t|do not) take\\b',
        ],
        example: 'I am allergic to penicillin.',
      },
      {
        id: 'dosage',
        label: 'Demander comment prendre le médicament',
        patterns: [
          '\\bhow (?:often|many times|long)\\b',
          '\\bhow (?:many|much) (?:tablets?|pills?|capsules?|drops?|spoons?|spoonfuls?|doses?|times|a day|per day)\\b',
          '\\b(?:how|when) (?:should|do|can) i (?:take|use|apply)\\b',
          '\\bshould i take\\b',
          '\\b(?:before|after) (?:or after )?(?:meals|eating|food)\\b',
          '\\bside effects?\\b',
          '\\bis it safe\\b',
        ],
        example: 'How often should I take these tablets?',
      },
      {
        id: 'price',
        label: 'Demander le prix',
        patterns: [
          '\\bhow much (?:is|are|does|do|will|would|did)\\b',
          '\\bwhat(?:\'s| is) the (?:price|cost)\\b',
          '\\bprice\\b',
          '\\bcosts?\\b',
          '\\b(?:can|could) i pay\\b',
          '\\bdo you (?:accept|take) (?:cards?|credit|visa|mastercard|contactless|cash)\\b',
          '\\bis it expensive\\b',
        ],
        example: 'How much does it cost?',
      },
    ],
    questions: {
      A: [
        q('What is the problem?', ['I have a…', 'My … hurts.'], ['headache = mal de tête', 'sore throat = mal de gorge', 'cough = toux', 'fever = fièvre']),
        q('How long have you felt like this?', ['Since…', 'For … days.'], ['day = jour', 'yesterday = hier', 'week = semaine', 'since = depuis']),
        q('Are you allergic to any medicine?', ['I am allergic to…', 'I am not allergic…'], ['allergic = allergique', 'medicine = médicament', 'pill = comprimé']),
        q('I can give you these tablets. Do you have a question about them?', ['How often…', 'How many tablets…'], ['tablet = comprimé', 'often = souvent', 'a day = par jour', 'to take = prendre']),
        q('Do you want to ask something about the price?', ['How much…', 'Can I pay by card?'], ['price = prix', 'to cost = coûter', 'card = carte', 'cash = espèces']),
        q('Is there anything else you would like to know?', ['Can I…', 'Is it…'], ['safe = sans danger', 'doctor = médecin', 'to rest = se reposer']),
      ],
      B: [
        q('Good morning. What seems to be the problem?', ['I have been having…', 'I have a terrible…'], ['symptom = symptôme', 'to hurt = faire mal', 'sore throat = mal de gorge', 'to feel dizzy = avoir la tête qui tourne']),
        q('I see. How long have you had these symptoms?', ['It started…', 'I have had it since…'], ['to start = commencer', 'ago = il y a', 'since = depuis', 'getting worse = qui empire']),
        q('Are you allergic to any medication, or are you taking anything else at the moment?', ['I am allergic to…', 'I am taking…'], ['allergy = allergie', 'to be on medication = suivre un traitement', 'blood pressure = tension', 'pills = comprimés']),
        q('I would recommend this syrup. Would you like me to explain how to use it, or do you have any questions about it?', ['How many times a day…', 'Should I take it…'], ['syrup = sirop', 'dose = dose', 'side effects = effets secondaires', 'before meals = avant les repas']),
        q('Do you have any questions about the price, or about whether it is covered by your insurance?', ['How much does it…', 'Can I pay…'], ['price = prix', 'insurance = assurance', 'prescription = ordonnance', 'receipt = reçu']),
        q('Is there anything else you would like to know before you go?', ['When should I…', 'What if I…'], ['to recover = guérir', 'to see a doctor = consulter un médecin', 'to get better = aller mieux']),
      ],
      C: [
        q('Good morning. How can I help you? Could you describe what is troubling you?', ['I have been suffering from…', 'I have had…'], ['to suffer from = souffrir de', 'persistent = persistant', 'to ache = faire mal', 'to feel run down = être épuisé']),
        q('How long have these symptoms persisted, and have they changed at all?', ['It began…', 'It has been going on for…'], ['to persist = persister', 'to worsen = empirer', 'on and off = par intermittence', 'since = depuis']),
        q('Do you have any known allergies, and are you currently on any other medication?', ['I am allergic to…', 'I am currently taking…'], ['known allergy = allergie connue', 'to be on medication = suivre un traitement', 'to interact = interagir', 'dosage = posologie']),
        q('I would suggest this treatment. Do you have any questions about how to take it, or about possible side effects?', ['How often should I…', 'Are there any side effects…'], ['treatment = traitement', 'side effect = effet secondaire', 'to take with food = prendre pendant les repas', 'to drive = conduire']),
        q('Would you like to know the price, or whether the cost can be reimbursed?', ['How much does it…', 'Could you tell me the price…'], ['to reimburse = rembourser', 'cost = coût', 'prescription = ordonnance', 'generic = générique']),
        q('Is there anything else you would like to ask before you leave?', ['One more thing…', 'Could you advise me on…'], ['to advise = conseiller', 'to see a doctor = consulter un médecin', 'if it persists = si cela persiste']),
      ],
    },
  },

  /* -------------------------------- BAGAGES ------------------------------- */
  {
    id: 'mission-luggage',
    title: 'Bagage perdu à l’aéroport',
    icon: 'luggage',
    description: 'Votre valise n’est pas arrivée : signalez la perte, décrivez le bagage et laissez vos coordonnées.',
    scenario:
      'Role-play. You are Emma, a patient agent at the lost luggage desk of an international airport. The learner is a passenger whose suitcase did not arrive. Stay in role at all times, speak in short turns (one or two sentences) and ask only one question at a time. Help the learner to give their flight details, describe the suitcase (colour, size, brand), say what is inside, give contact details or a delivery address, and ask what will happen next. Be reassuring. If the learner is stuck, give examples (for example: colour, size, a label). Repeat important corrections naturally, without lecturing.',
    role: 'Agente du service bagages',
    topicEn: 'reporting lost luggage at the airport desk (role-play: you are the baggage desk agent)',
    opening: {
      A: 'Hello. I am sorry about your bag. I am here to help you.',
      B: 'Hello, and I am very sorry to hear that your luggage did not arrive. Let us see what we can do.',
      C: 'Good afternoon, and please accept my apologies for the inconvenience. We will do everything we can to trace your luggage.',
    },
    goals: [
      {
        id: 'flight',
        label: 'Préciser votre vol ou votre provenance',
        patterns: [
          '\\bflight\\s+(?:number\\s+|no\\.?\\s*)?(?:[a-z]\\s*){0,3}\\d+',
          '\\b(?:arrived|came|flew|landed|travell?ed|coming|flying|was on)\\b.*\\bfrom\\s+[a-z]+',
          '\\bflight\\b.*\\b(?:from|to)\\s+[a-z]+',
          '\\bmy flight (?:was|is|from|number)\\b',
          '\\b(?:on|from) flight\\b',
        ],
        example: 'I arrived on flight BA 305 from London.',
      },
      {
        id: 'describe',
        label: 'Décrire votre valise',
        patterns: [
          '\\b(?:black|blue|red|green|grey|gray|brown|white|yellow|pink|purple|orange|silver|navy|beige)\\b',
          '\\b(?:small|large|big|medium|heavy|hard|soft|leather|plastic|cloth|fabric)\\b',
          '\\b(?:wheels|handle|strap|label|tag|sticker|ribbon|zip|padlock)\\b',
        ],
        example: 'It is a large black suitcase with a red ribbon.',
      },
      {
        id: 'contents',
        label: 'Dire ce que contient la valise',
        patterns: [
          '\\b(?:inside|contains?|contained|in it)\\b',
          '\\bthere (?:is|are|was|were)\\b',
          '\\b(?:clothes|shoes|laptop|camera|medicine|documents|books|gifts|souvenirs|toiletries|passport|charger|jacket|coat|dress|shirts?|trousers|jeans)\\b',
          '\\bi (?:packed|put)\\b',
        ],
        example: 'There are clothes, two pairs of shoes and a laptop in it.',
      },
      {
        id: 'contact',
        label: 'Donner vos coordonnées',
        patterns: [
          '\\bmy (?:phone|mobile|cell|telephone|number|email|e-mail|address|hotel)\\b',
          '\\b(?:i(?:\'m| am) )?staying (?:at|in)\\b',
          '\\b(?:send|deliver|bring)\\b.*\\b(?:hotel|address|home|house|flat)\\b',
          '\\b(?:phone|mobile|telephone) number\\b',
          '\\b\\d(?:[ -]?\\d){5,}\\b',
          '\\be-?mail\\b',
        ],
        example: 'I am staying at the Hilton hotel and my phone number is 0612345678.',
      },
      {
        id: 'ask',
        label: 'Demander quand la valise sera retrouvée',
        patterns: [
          '\\bwhen (?:will|can|do you think|would|could)\\b.*\\b(?:bag|bags|luggage|suitcase|case|arrive|find|deliver|back|get)\\b',
          '\\bhow long\\b',
          '\\bhow (?:soon|quickly)\\b',
          '\\bwhat (?:will|should|happens|do i do)\\b',
          '\\bwill (?:you|it|they)\\b.*\\b(?:find|deliver|send|arrive)\\b',
          '\\bhow (?:will|can|do) i\\b',
          '\\bcompensation\\b',
        ],
        example: 'When will you find my suitcase?',
      },
    ],
    questions: {
      A: [
        q('Which flight did you arrive on?', ['I arrived on flight…', 'I came from…'], ['flight = vol', 'to arrive = arriver', 'from = de', 'number = numéro']),
        q('What does your suitcase look like?', ['It is a… suitcase.', 'It is… and…'], ['colour = couleur', 'big = grand', 'small = petit', 'wheels = roulettes']),
        q('What is inside your suitcase?', ['There are…', 'Inside, I have…'], ['clothes = vêtements', 'shoes = chaussures', 'inside = à l’intérieur', 'laptop = ordinateur portable']),
        q('Where are you staying, and what is your phone number?', ['I am staying at…', 'My phone number is…'], ['hotel = hôtel', 'address = adresse', 'phone number = numéro de téléphone']),
        q('Do you have a question about what happens next?', ['When will…', 'How long…'], ['to find = retrouver', 'tomorrow = demain', 'to send = envoyer']),
        q('Is there anything else you would like to know?', ['Can I…', 'What do I do if…'], ['to wait = attendre', 'to call = appeler', 'help = aide']),
      ],
      B: [
        q('Could you tell me which flight you arrived on and where you flew from?', ['I arrived on flight… from…', 'My flight number was…'], ['flight number = numéro de vol', 'to land = atterrir', 'connection = correspondance', 'baggage claim = livraison des bagages']),
        q('Can you describe your suitcase for me, for example its colour, size and brand?', ['It is a… suitcase with…', 'It has a… on it'], ['brand = marque', 'hard-shell = rigide', 'strap = sangle', 'tag = étiquette']),
        q('What was inside your luggage? Were there any valuable items?', ['I packed…', 'There was a… inside'], ['valuables = objets de valeur', 'to pack = faire sa valise', 'fragile = fragile', 'medication = médicaments']),
        q('How can we reach you when we find it? Where will you be staying?', ['I am staying at…', 'You can call me on…'], ['to reach = joindre', 'to deliver = livrer', 'to stay at = loger à', 'email address = adresse e-mail']),
        q('Do you have any questions about the procedure, for example how long it usually takes?', ['How long will it…', 'Will you deliver it…'], ['procedure = procédure', 'to trace = retrouver la trace de', 'delivery = livraison', 'to track = suivre']),
        q('Is there anything else you would like to know about your claim?', ['What happens if…', 'Could you tell me…'], ['claim = déclaration', 'compensation = indemnisation', 'reference number = numéro de dossier']),
      ],
      C: [
        q('May I have the details of your flight, including the departure city and the flight number?', ['I flew in on flight…', 'My flight originated in…'], ['departure city = ville de départ', 'to originate = partir de', 'to transfer = changer d’avion', 'itinerary = itinéraire']),
        q('Could you describe the suitcase as precisely as possible, with any distinguishing features?', ['It is a… with…', 'It can be recognised by…'], ['distinguishing feature = signe distinctif', 'scratched = rayé', 'dented = cabossé', 'luggage tag = étiquette à bagage']),
        q('Would you mind telling me what the suitcase contained, and whether anything of particular value was in it?', ['It contained…', 'Among other things, there was…'], ['to contain = contenir', 'of value = de valeur', 'to be insured = être assuré', 'belongings = affaires']),
        q('Where may we contact you, and where would you like the suitcase delivered once it has been located?', ['You can reach me on…', 'Please deliver it to…'], ['to contact = contacter', 'to locate = localiser', 'to deliver = livrer', 'forwarding address = adresse de réexpédition']),
        q('Do you have any queries about the procedure, such as how long the search is likely to take?', ['I would like to know how long…', 'Could you explain what happens if…'], ['query = question', 'search = recherche', 'likely = probable', 'to be reimbursed = être remboursé']),
        q('Is there anything else you would like to ask about your claim or your entitlements?', ['Could you tell me whether…', 'What compensation…'], ['entitlement = droit', 'compensation = indemnisation', 'to claim = réclamer', 'essentials = produits de première nécessité']),
      ],
    },
  },

  /* ------------------------------ RETOUR AU MAGASIN ------------------------------ */
  {
    id: 'mission-shop-return',
    title: 'Rendre un article',
    icon: 'shopping',
    description: 'Un article ne vous convient pas : expliquez le problème, présentez le ticket et obtenez un remboursement ou un échange.',
    scenario:
      'Role-play. You are Emma, a polite shop assistant at the customer service desk of a clothing and electronics store. The learner is a customer who wants to return or exchange an item. Stay in role at all times, speak in short turns (one or two sentences) and ask only one question at a time. Help the learner to say what they bought, explain the problem, show the receipt, say whether they want a refund or an exchange, and ask about the return policy. If the learner is stuck, offer two choices. Repeat important corrections naturally, without lecturing.',
    role: 'Vendeuse',
    topicEn: 'returning or exchanging an item in a shop (role-play: you are the shop assistant)',
    opening: {
      A: 'Hello. Welcome to our shop.',
      B: 'Hello, and welcome to customer service. I will be glad to help you.',
      C: 'Good afternoon, and welcome to our customer service desk. I will be glad to be of assistance.',
    },
    goals: [
      {
        id: 'item',
        label: 'Dire quel article vous rapportez',
        patterns: [
          '\\b(?:bought|purchased|ordered)\\b',
          '\\b(?:this|these|the|a|my) (?:jumper|sweater|shirt|t-shirt|jacket|coat|dress|skirt|shoes|boots|trainers|trousers|jeans|phone|headphones|lamp|kettle|bag|item|product|toaster|watch|laptop|speaker|camera|hoodie|scarf|hat|vacuum cleaner)\\b',
        ],
        example: 'I bought this jacket last week.',
      },
      {
        id: 'reason',
        label: 'Expliquer le problème',
        patterns: [
          '\\b(?:too|not) (?:small|big|large|tight|loose|long|short|expensive|heavy|good|right|working)\\b',
          '\\b(?:broken|damaged|faulty|defective|torn|stained|scratched|cracked|ripped|missing)\\b',
          '\\b(?:doesn\'t|does not|isn\'t|is not|won\'t|stopped) (?:work|working|fit|suit|turn on)\\b',
          '\\b(?:don\'t|do not|didn\'t|did not) like\\b',
          '\\b(?:wrong|different) (?:size|colour|color)\\b',
          '\\bthere(?:\'s| is) (?:a )?(?:problem|hole|stain|crack)\\b',
          '\\b(?:zip|button|screen|battery|sole|strap|heel)\\b.*\\b(?:broke|broken|came off|fell off)\\b',
        ],
        example: 'It is too small for me.',
      },
      {
        id: 'receipt',
        label: 'Présenter le ticket de caisse',
        patterns: ['\\breceipt\\b', '\\bproof of purchase\\b', '\\binvoice\\b', '\\bbank statement\\b'],
        example: 'Yes, here is the receipt.',
      },
      {
        id: 'preference',
        label: 'Choisir un remboursement ou un échange',
        patterns: [
          '\\b(?:refund|money back|exchange|swap|replacement|replace|credit note|voucher|store credit)\\b',
          '\\b(?:different|another|bigger|smaller) (?:size|one|colour|color)\\b',
          '\\ba new one\\b',
          '\\bget my money\\b',
        ],
        example: 'I would like a refund, please.',
      },
      {
        id: 'ask',
        label: 'Poser une question sur la politique de retour',
        patterns: [
          '\\bhow long\\b',
          '\\bhow (?:soon|quickly|many days)\\b',
          '\\bwhen (?:will|do|can|would)\\b',
          '\\bwhat(?:\'s| is| are) (?:your|the) (?:return |refund |exchange )?(?:policy|conditions|rules)\\b',
          '\\bdo you (?:accept|offer|have|give)\\b',
          '\\bwill i (?:get|receive)\\b',
        ],
        example: 'How long will it take to get the refund?',
      },
    ],
    questions: {
      A: [
        q('What are you bringing back today?', ['I bought…', 'This is a…'], ['shirt = chemise', 'jacket = veste', 'shoes = chaussures', 'to buy = acheter']),
        q('What is the problem with it?', ['It is too…', 'It is broken.'], ['too big = trop grand', 'too small = trop petit', 'broken = cassé', 'to fit = aller (taille)']),
        q('Do you have the receipt?', ['Yes, here is…', 'No, I lost…'], ['receipt = ticket de caisse', 'to lose = perdre', 'here = voici']),
        q('Do you want your money back, or do you want another one?', ['I would like a…', 'Can I have…'], ['refund = remboursement', 'exchange = échange', 'size = taille', 'colour = couleur']),
        q('Do you have a question about our shop rules?', ['How long…', 'Can I…'], ['rule = règle', 'day = jour', 'to take = prendre']),
        q('Is there anything else you would like to know?', ['Do you…', 'When…'], ['card = carte', 'money = argent', 'to wait = attendre']),
      ],
      B: [
        q('Hello. What can I do for you today? What would you like to return?', ['I bought a… last week.', 'I would like to return this…'], ['to return = rapporter', 'to purchase = acheter', 'last week = la semaine dernière', 'item = article']),
        q('I see. What is wrong with it?', ['The problem is that…', 'It does not…'], ['faulty = défectueux', 'damaged = abîmé', 'to fit = aller (taille)', 'to stop working = tomber en panne']),
        q('Do you have the receipt with you, or any other proof of purchase?', ['Yes, here it is…', 'I have lost the…'], ['receipt = ticket de caisse', 'proof of purchase = preuve d’achat', 'to pay by card = payer par carte', 'bank statement = relevé bancaire']),
        q('Would you prefer a refund, or would you like to exchange it for something else?', ['I would prefer a…', 'Could I exchange it for…'], ['refund = remboursement', 'exchange = échange', 'credit note = avoir', 'to replace = remplacer']),
        q('Do you have any questions about our returns policy?', ['How long…', 'Do you accept…'], ['policy = politique', 'within thirty days = sous trente jours', 'to be eligible = être admissible', 'condition = état']),
        q('Is there anything else you would like to know before I process this?', ['When will I…', 'Will I get…'], ['to process = traiter', 'account = compte', 'bank account = compte bancaire', 'to take a few days = prendre quelques jours']),
      ],
      C: [
        q('Good afternoon. How may I help you? What have you brought in today?', ['I purchased this… recently.', 'I would like to return…'], ['to purchase = acheter', 'recently = récemment', 'item = article', 'to bring in = rapporter']),
        q('I am sorry to hear that. Could you explain what exactly is wrong with it?', ['Unfortunately, it…', 'It turned out that…'], ['defective = défectueux', 'to malfunction = mal fonctionner', 'wear and tear = usure', 'not as described = non conforme']),
        q('Would you happen to have the receipt, or some other proof of purchase?', ['I have the receipt here…', 'I am afraid I no longer have…'], ['proof of purchase = preuve d’achat', 'to misplace = égarer', 'invoice = facture', 'statement = relevé']),
        q('What would you prefer: a full refund, an exchange, or perhaps a credit note?', ['I would prefer…', 'Would it be possible to…'], ['full refund = remboursement intégral', 'credit note = avoir', 'to exchange = échanger', 'to be entitled to = avoir droit à']),
        q('Do you have any queries about our returns policy or the conditions that apply?', ['Could you tell me how long…', 'What are the conditions for…'], ['conditions = conditions', 'to apply = s’appliquer', 'statutory rights = droits légaux', 'warranty = garantie']),
        q('Is there anything else you would like to ask before I complete the return?', ['One more thing…', 'How long will the refund…'], ['to complete = finaliser', 'to be credited = être crédité', 'warranty = garantie', 'to appreciate = apprécier']),
      ],
    },
  },

  /* -------------------------------- GARE -------------------------------- */
  {
    id: 'mission-train',
    title: 'À la gare',
    icon: 'train',
    description: 'Achetez un billet de train, demandez le quai du départ et renseignez-vous pour vous orienter dans la gare.',
    scenario:
      'Role-play. You are Emma, a helpful ticket clerk at a railway station ticket office. The learner is a traveller who wants to buy a ticket. Stay in role at all times, speak in short turns (one or two sentences) and ask only one question at a time. Help the learner to say where they want to go, choose the type of ticket (single or return, class), say when they want to travel, ask which platform the train leaves from, and ask for directions inside the station (toilets, left luggage, exit). If the learner is stuck, offer two choices. Repeat important corrections naturally, without lecturing.',
    role: 'Guichetière',
    topicEn: 'buying a train ticket and asking for the platform and directions at a station (role-play: you are the ticket clerk)',
    opening: {
      A: 'Good morning. Welcome to the ticket office.',
      B: 'Good morning, and welcome to the ticket office. I will be happy to help you with your journey.',
      C: 'Good morning, and welcome to the ticket office. I will do my best to make your journey as smooth as possible.',
    },
    goals: [
      {
        id: 'destination',
        label: 'Dire où vous voulez aller',
        patterns: [
          '\\b(?:ticket|tickets|train|seat|seats|return|single)\\b.*\\bto\\s+[a-z]+',
          '\\b(?:go|going|travel|travelling|traveling|get|getting|head|heading)\\s+to\\s+[a-z]+',
          '\\bdestination\\b',
        ],
        example: 'A return ticket to Edinburgh, please.',
      },
      {
        id: 'ticket',
        label: 'Choisir le type de billet',
        patterns: [
          '\\b(?:single|return|round trip|round-trip|one-way|one way|open return|first class|second class|standard class|first-class|standard|economy)\\b',
          '\\b(?:one|two|three|four|a|\\d) (?:adult|child|children|student|senior)s?\\b',
          '\\b(?:one|two|three|four|\\d)\\s+tickets?\\b',
          '\\bwith (?:a )?(?:railcard|discount|reduction)\\b',
        ],
        example: 'I would like a return ticket in second class.',
      },
      {
        id: 'time',
        label: 'Préciser le jour et l’heure du départ',
        patterns: [
          '\\b(?:at|around|about|before|after|by)\\s+(?:\\d|noon|midday|midnight)',
          '\\b\\d{1,2}(?::| )?\\d{0,2}\\s*(?:am|pm|a\\.m\\.|p\\.m\\.|o\'clock)\\b',
          `\\b(?:tomorrow|today|tonight|this (?:morning|afternoon|evening)|next \\w+|on (?:${DAYS})|in the (?:morning|afternoon|evening))\\b`,
          '\\b(?:the )?(?:first|next|last|earliest|latest) train\\b',
          '\\bo\'clock\\b',
        ],
        example: 'I want to leave tomorrow morning at nine o\'clock.',
      },
      {
        id: 'platform',
        label: 'Demander le quai du départ',
        patterns: [
          '\\bplatform\\b',
          '\\bwhere (?:does|do) (?:the|my|this) train (?:leave|depart|go)\\b',
          '\\bwhere (?:is|\'s) (?:the )?(?:departure|train)\\b',
        ],
        example: 'Which platform does the train leave from?',
      },
      {
        id: 'directions',
        label: 'Demander votre chemin dans la gare',
        patterns: [
          '\\bwhere (?:is|are|\'s)\\s+(?!(?:the )?platform)(?!(?:the )?train)(?!(?:the )?departure)',
          '\\bhow (?:do|can) i (?:get to|find|reach)\\b',
          '\\b(?:is there|are there) (?:a|an|any)\\b',
          '\\bwhere can i\\b',
          '\\bwhich way\\b',
          '\\bcould you tell me where\\b',
        ],
        example: 'Where are the toilets, please?',
      },
    ],
    questions: {
      A: [
        q('Where would you like to go today?', ['I want to go to…', 'A ticket to…, please.'], ['ticket = billet', 'to go = aller', 'city = ville']),
        q('Would you like a single or a return ticket?', ['A single…', 'A return…'], ['single = aller simple', 'return = aller-retour', 'first class = première classe', 'second class = seconde classe']),
        q('When do you want to travel?', ['Tomorrow at…', 'I want to leave…'], ['tomorrow = demain', 'morning = matin', 'afternoon = après-midi', 'o’clock = heure']),
        q('Here is your ticket. Do you have a question about the train?', ['Which platform…', 'What time…'], ['platform = quai', 'train = train', 'to leave = partir']),
        q('Do you need to know anything else about the station?', ['Where is…', 'Is there a…'], ['toilets = toilettes', 'exit = sortie', 'café = café', 'lift = ascenseur']),
        q('Is there anything else you would like to know?', ['Where can I…', 'How do I get to…'], ['bus = bus', 'taxi = taxi', 'map = plan']),
      ],
      B: [
        q('Good morning. Where are you travelling to today?', ['I would like to go to…', 'I need a ticket to…'], ['to travel = voyager', 'to get to = se rendre à', 'destination = destination', 'journey = trajet']),
        q('Would you like a single or a return ticket, and do you want first or second class?', ['I would like a… in…', 'A return in second class, please'], ['one-way = aller simple', 'return = aller-retour', 'standard class = seconde classe', 'railcard = carte de réduction']),
        q('When would you like to travel? Do you have a preferred departure time?', ['I would like to leave…', 'The earliest train…'], ['departure = départ', 'earliest = le plus tôt', 'preferred = préféré', 'to arrive by = arriver avant']),
        q('Here you are. That will be forty pounds. Do you have any questions about your train?', ['Which platform does…', 'Is it a direct train?'], ['platform = quai', 'direct = direct', 'to change trains = changer de train', 'delay = retard']),
        q('Do you need any directions inside the station, for example to the toilets or the left luggage office?', ['Where can I find…', 'How do I get to…'], ['left luggage = consigne', 'exit = sortie', 'escalator = escalator', 'waiting room = salle d’attente']),
        q('Is there anything else you would like to know before you go?', ['Could you tell me where…', 'Is there a… nearby?'], ['nearby = à proximité', 'taxi rank = station de taxis', 'timetable = horaires']),
      ],
      C: [
        q('Good morning. How may I help you? Where would you like to travel to today?', ['I would like to travel to…', 'I need to get to…'], ['to make one’s way to = se rendre à', 'itinerary = itinéraire', 'to book = réserver', 'connection = correspondance']),
        q('Would you prefer a single or a return, and which class would you like to travel in?', ['I would opt for a…', 'A return, standard class, please'], ['to opt for = opter pour', 'open return = retour ouvert', 'first class = première classe', 'flexible fare = tarif flexible']),
        q('When are you planning to travel, and is there a time by which you need to arrive?', ['I would like to depart…', 'I need to be there by…'], ['to depart = partir', 'to be there by = y être avant', 'rush hour = heure de pointe', 'off-peak = heures creuses']),
        q('Here is your ticket. Do you have any questions about the service, such as the platform or any changes?', ['Could you tell me which platform…', 'Is there any need to change…'], ['platform = quai', 'to change trains = changer de train', 'service = liaison', 'to be subject to delays = être sujet à des retards']),
        q('Would you like any directions within the station, for instance to the facilities or the exit?', ['Could you tell me where…', 'How would I get to…'], ['facilities = installations', 'concourse = hall de gare', 'left-luggage office = consigne', 'signposted = indiqué']),
        q('Is there anything else you would like to ask before you go?', ['One last thing…', 'Could you point me towards…'], ['to point someone towards = indiquer le chemin', 'taxi rank = station de taxis', 'timetable = horaires', 'to be much obliged = être très reconnaissant']),
      ],
    },
  },
];
