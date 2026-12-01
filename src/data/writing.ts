/* ------------------------------------------------------------------
 * Atelier d’écriture guidée : quatre sujets par niveau, alignés sur
 * les thèmes des leçons, avec des expressions utiles et un modèle.
 * ------------------------------------------------------------------ */

import type { Level } from '../types';

export interface WritingPrompt {
  id: string; // ex. 'w-a1-1'
  level: Level;
  title: string; // français, court
  instruction: string; // français, tâche concrète
  minWords: number;
  hints: string[]; // 4 à 6 expressions anglaises utiles
  model: string; // réponse modèle sans erreur, d’au moins minWords mots
}

export const WRITING_PROMPTS: WritingPrompt[] = [
  /* ---------------------------------- A1 ---------------------------------- */
  {
    id: 'w-a1-1',
    level: 'A1',
    title: 'Se présenter',
    instruction: 'Écrivez un court texte pour vous présenter : votre prénom, votre âge, votre ville et votre métier ou vos études.',
    minWords: 25,
    hints: ['My name is…', 'I am … years old.', 'I live in…', 'I work as a…', 'I like…'],
    model:
      'Hello! My name is Claire. I am twenty-eight years old and I live in Lyon, in France. I am a nurse and I work in a big hospital. I like music, cooking and walking with my dog. I have a brother and a sister.',
  },
  {
    id: 'w-a1-2',
    level: 'A1',
    title: 'Ma famille',
    instruction: 'Présentez votre famille à un ami : qui la compose, comment elle s’appelle et ce que chacun fait.',
    minWords: 25,
    hints: ['This is my…', 'I have a…', 'My mother is a…', 'He is … years old.', 'We live in…'],
    model:
      'This is my family. I have a mother, a father and a little brother. My mother is a teacher and my father is a driver. My brother is ten years old and he loves football. We live in a small house near the park.',
  },
  {
    id: 'w-a1-3',
    level: 'A1',
    title: 'Ma journée',
    instruction: 'Décrivez votre journée habituelle : l’heure du lever, du travail ou de l’école, des repas et du coucher.',
    minWords: 25,
    hints: ['I get up at…', 'I have breakfast…', 'I go to work by…', 'In the evening, I…', 'I go to bed at…'],
    model:
      'I get up at seven o’clock and I have breakfast at half past seven. I go to work by bus. I start at nine and I have lunch at one. In the evening, I cook dinner and watch television. I go to bed at eleven.',
  },
  {
    id: 'w-a1-4',
    level: 'A1',
    title: 'Faire les courses',
    instruction: 'Écrivez un message à un ami pour lui demander de faire les courses : dites ce dont vous avez besoin, en quelle quantité, et ce que vous allez cuisiner.',
    minWords: 25,
    hints: ['Can you…, please?', 'I need some…', 'a kilo of…', 'a bottle of…', 'Thank you very much!'],
    model:
      'Hi Paul! Can you go to the shop for me, please? I need some bread, two kilos of potatoes and a bottle of milk. We don’t have any eggs, so please buy twelve. I am going to make a big soup tonight. Thank you very much!',
  },

  /* ---------------------------------- A2 ---------------------------------- */
  {
    id: 'w-a2-1',
    level: 'A2',
    title: 'Mon dernier week-end',
    instruction: 'Racontez votre dernier week-end à un ami : où vous êtes allé(e), ce que vous avez fait et ce que vous avez aimé ou non.',
    minWords: 40,
    hints: ['Last weekend, I…', 'We went to…', 'In the afternoon…', 'It was…', 'I really enjoyed…'],
    model:
      'Last weekend I visited my cousin in Bordeaux. We went to a market on Saturday morning and I bought some fresh fruit. In the afternoon we walked along the river because the weather was beautiful. On Sunday it rained, so we stayed at home and watched a film. I really enjoyed the weekend, but I was tired on Monday.',
  },
  {
    id: 'w-a2-2',
    level: 'A2',
    title: 'Projets de voyage',
    instruction: 'Écrivez à un ami pour lui parler du voyage que vous allez faire l’été prochain : destination, durée, transport et activités prévues.',
    minWords: 40,
    hints: ['I am going to…', 'We are going to stay…', 'I will…', 'next summer', 'Would you like to…?'],
    model:
      'Hi Sam, I am going to travel to Portugal next summer. We are going to stay in Lisbon for ten days and then we will take the train to Porto. I am going to visit the old town, try the local food and swim in the sea. My sister is coming with me. Would you like to join us for a few days?',
  },
  {
    id: 'w-a2-3',
    level: 'A2',
    title: 'Comparer deux villes',
    instruction: 'Comparez deux villes que vous connaissez (taille, climat, prix, ambiance) et dites laquelle vous préférez.',
    minWords: 40,
    hints: ['… is bigger than…', 'more expensive than', 'as … as', 'the best…', 'I prefer… because…'],
    model:
      'Paris is bigger than Nantes and it is more expensive. In Paris there are more museums, but the streets are noisier and more crowded. Nantes is smaller, quieter and cheaper. The weather is also a little warmer there. I think Nantes is the best city to live in, but Paris is more exciting for a holiday.',
  },
  {
    id: 'w-a2-4',
    level: 'A2',
    title: 'Une invitation',
    instruction: 'Écrivez un message à un ami pour l’inviter à dîner samedi : dites où, à quelle heure et ce que vous allez cuisiner.',
    minWords: 40,
    hints: ['Would you like to come to…?', 'at half past seven', 'I am going to cook…', 'You can bring…', 'See you soon!'],
    model:
      'Hi Léa, would you like to come to dinner on Saturday? It is at my flat, 12 Rose Street, at half past seven. I am going to cook a vegetable lasagne and a chocolate cake. Please tell me if you don’t eat cheese. You can bring a bottle of juice if you want. See you soon!',
  },

  /* ---------------------------------- B1 ---------------------------------- */
  {
    id: 'w-b1-1',
    level: 'B1',
    title: 'Mes expériences',
    instruction: 'Écrivez à un correspondant anglais pour lui raconter trois expériences marquantes de votre vie : ce que vous avez déjà fait, ce que vous n’avez jamais fait.',
    minWords: 60,
    hints: ['I have never…', 'I have already…', 'Have you ever…?', 'for the first time', 'one of the best… of my life'],
    model:
      'Dear Alex, I would like to tell you about some of my experiences. I have travelled to eight countries, but I have never been to Asia. Last year I climbed a mountain for the first time, and it was one of the best days of my life. I have also learned to play the guitar, although I am not very good yet. I have never eaten insects, and I do not want to try! Have you ever done anything that surprised you? Write soon, Marie',
  },
  {
    id: 'w-b1-2',
    level: 'B1',
    title: 'Donner des conseils',
    instruction: 'Un ami anglophone va s’installer en France pour son travail. Écrivez-lui des conseils : ce qu’il doit ou devrait faire, ce qu’il n’a pas besoin de faire et ce qu’il ne doit surtout pas faire.',
    minWords: 60,
    hints: ['You should…', 'You must…', 'You have to…', 'You don’t have to…', 'You mustn’t…'],
    model:
      'Moving to France is exciting, but there are a few things you should know. You must open a bank account quickly, and you have to register with a doctor. You don’t have to speak perfect French, but you should try to learn the basics. You mustn’t forget to say hello when you enter a shop, because people think it is rude. Finally, you should take your time and enjoy the food!',
  },
  {
    id: 'w-b1-3',
    level: 'B1',
    title: 'Raconter une histoire',
    instruction: 'Racontez une anecdote : un jour où quelque chose d’inattendu s’est produit. Utilisez le prétérit, le past continuous et le past perfect.',
    minWords: 60,
    hints: ['One day, I was… when…', 'While I was…', 'I had already…', 'Suddenly…', 'In the end…'],
    model:
      'One rainy morning I was waiting for the bus when I realised that I had left my wallet at home. I was very nervous because I had an important interview at nine. While I was thinking about what to do, an old neighbour stopped his car and offered me a lift. We talked about the weather all the way. I arrived on time, and in the end I got the job!',
  },
  {
    id: 'w-b1-4',
    level: 'B1',
    title: 'Et si… ?',
    instruction: 'Écrivez un paragraphe sur ce que vous feriez si vous gagniez à la loterie, et sur ce que vous ferez le mois prochain si vous avez du temps libre.',
    minWords: 60,
    hints: ['If I won…, I would…', 'If I have…, I will…', 'unless', 'I wouldn’t…', 'However,'],
    model:
      'If I won the lottery, I would travel around the world for a year. I would also buy a small house near the sea and give some money to my family. However, I wouldn’t stop working completely, because I would get bored. Next month, if I have some free time, I will visit my grandparents and help them in their garden. Unless it rains, we will have lunch outside.',
  },

  /* ---------------------------------- B2 ---------------------------------- */
  {
    id: 'w-b2-1',
    level: 'B2',
    title: 'Présenter votre ville',
    instruction: 'Rédigez un texte pour un guide touristique qui présente votre ville ou votre région : histoire, monuments, spécialités. Utilisez le passif (is known for, was built, is said to…).',
    minWords: 90,
    hints: ['is known for…', 'was built in…', 'is said to be…', 'is visited by…', 'If you visit…, you will…'],
    model:
      'Annecy, in the French Alps, is often described as the Venice of the Alps. The old town was built around a medieval castle, and its canals are lined with colourful houses. The lake is said to be one of the cleanest in Europe, so it is visited by thousands of swimmers every summer. Local specialities such as tartiflette and reblochon cheese are served in almost every restaurant. If you visit in July, you will also be able to watch the fireworks, which are launched over the water every year. Whatever the season, the town is a perfect place to relax and enjoy the mountains.',
  },
  {
    id: 'w-b2-2',
    level: 'B2',
    title: 'Rapporter une conversation',
    instruction: 'Vous avez assisté à un entretien d’embauche. Racontez-le à un collègue au discours indirect : ce que le recruteur a demandé, ce que la candidate a répondu et ce qu’elle a promis.',
    minWords: 90,
    hints: ['She asked me whether…', 'He explained that…', 'He told her that…', 'She promised to…', 'She added that…'],
    model:
      'Yesterday I sat in on an interview for the marketing job. The recruiter asked the candidate why she wanted to leave her current company, and she explained that she had been looking for new challenges. Then he wanted to know whether she could work under pressure. She replied that she had managed several projects at the same time and added that she was willing to travel. At the end, the recruiter told her that he would contact her by Friday, and she promised to send her portfolio that evening. Overall, I thought she made an excellent impression.',
  },
  {
    id: 'w-b2-3',
    level: 'B2',
    title: 'Un regret',
    instruction: 'Écrivez un texte personnel sur une décision que vous regrettez : ce que vous auriez dû faire, ce qui se serait passé autrement et ce que vous souhaiteriez aujourd’hui.',
    minWords: 90,
    hints: ['I wish I had…', 'If I had…, I would have…', 'I should have…', 'If only…', 'It is never too late to…'],
    model:
      'Looking back, I wish I had studied abroad when I had the chance. At the time I was afraid of leaving my friends, so I turned the offer down. If I had accepted it, I would have improved my English much faster, and I might have met people from all over the world. I should have listened to my teacher, who kept telling me it was a unique opportunity. Of course, I cannot change the past, but I am determined not to make the same mistake twice. If only I had been braver, but it is never too late to start.',
  },
  {
    id: 'w-b2-4',
    level: 'B2',
    title: 'Phrasal verbs au travail',
    instruction: 'Écrivez un e-mail à votre équipe pour annoncer qu’une réunion est reportée et que vous reprenez un projet : utilisez au moins quatre phrasal verbs (put off, take over, sort out, carry on…).',
    minWords: 90,
    hints: ['put off', 'call off', 'take over', 'sort out', 'hand in', 'get back to me'],
    model:
      'Hi everyone, I am afraid we have to put off tomorrow’s meeting because the client called off the visit. I will take over the project from Julia while she is away, and I will sort out the last problems with the supplier this week. In the meantime, please carry on with your usual tasks and hand in your reports by Friday. If anything comes up, do not hesitate to get back to me. I will let you know the new date as soon as I find out. Thank you for your patience, Laura',
  },

  /* ---------------------------------- C1 ---------------------------------- */
  {
    id: 'w-c1-1',
    level: 'C1',
    title: 'Essai argumenté',
    instruction: 'Rédigez un essai argumenté : le télétravail devrait-il devenir la norme ? Présentez les arguments pour et contre, puis concluez avec nuance.',
    minWords: 120,
    hints: ['Proponents argue that…', 'Critics, however, point out that…', 'Moreover,', 'On balance,', 'provided that…', 'It seems to me that…'],
    model:
      'Few debates have divided employers and employees as sharply as the question of remote work. Proponents argue that working from home saves commuting time, reduces costs and gives staff greater autonomy, which in turn tends to boost motivation and productivity. Moreover, companies can recruit talent regardless of geography. Critics, however, point out that isolation may erode team spirit, and that younger employees in particular miss out on informal learning from more experienced colleagues. Nor should we overlook the fact that not every home offers a quiet, suitable workspace. On balance, it seems to me that remote work should not become the norm for everyone, but rather an option that is carefully tailored to each role. A hybrid model, combining two or three days at home with regular face-to-face meetings, appears to offer the best of both worlds, provided that clear expectations are set from the outset.',
  },
  {
    id: 'w-c1-2',
    level: 'C1',
    title: 'Lettre de réclamation',
    instruction: 'Écrivez une lettre formelle de réclamation à une compagnie aérienne : vol retardé, bagage perdu, demande de dédommagement. Soignez le registre et la structure.',
    minWords: 120,
    hints: ['I am writing to complain about…', 'I would be grateful if you could…', 'I enclose…', 'I would also like to be informed of…', 'I look forward to receiving your reply', 'Yours faithfully,'],
    model:
      'Dear Sir or Madam, I am writing to complain about the treatment I received on flight FR 482 from Dublin to Paris on 14 March. The flight was delayed by almost five hours, and no information was given to passengers during that time. On arrival, I discovered that my suitcase had not been loaded onto the aircraft. Although I reported the matter at the baggage desk, I have still not received any update, and I was forced to buy clothes and toiletries at my own expense. I would therefore be grateful if you could trace my luggage without further delay and reimburse the sum of 180 euros, for which I enclose the receipts. I would also like to be informed of the compensation to which I am entitled under European regulations. I look forward to receiving your reply within fourteen days. Yours faithfully, Thomas Girard',
  },
  {
    id: 'w-c1-3',
    level: 'C1',
    title: 'Analyse nuancée',
    instruction: 'Rédigez un paragraphe d’analyse sur l’impact des réseaux sociaux sur la concentration des jeunes, en nuançant vos affirmations (tend to, may, it appears that…).',
    minWords: 120,
    hints: ['There is some evidence that…', 'tend to…', 'It would be misleading to…', 'may also be affected by…', 'Furthermore,', 'further research is needed'],
    model:
      'There is a widespread belief that social media is eroding young people’s ability to concentrate, and there is certainly some evidence to support this view. Studies suggest that constant notifications tend to fragment attention, making it harder for teenagers to read at length or to complete a demanding task. It would be misleading, however, to conclude that the platforms are solely to blame. Concentration may also be affected by sleep, stress and the way schools are organised. Furthermore, social media appears to have some positive effects, since it can encourage creativity and help young people to stay in touch with their friends. In short, the relationship is probably more complex than headlines suggest, and further research is needed before any firm conclusions can be drawn.',
  },
  {
    id: 'w-c1-4',
    level: 'C1',
    title: 'Recommandation professionnelle',
    instruction: 'Rédigez un court rapport destiné à votre direction qui recommande l’adoption d’un nouvel outil de travail : situation actuelle, avantages, coûts et recommandation. Utilisez des collocations d’affaires.',
    minWords: 120,
    hints: ['At present,', 'to streamline our workflow', 'the initial outlay', 'to recoup an investment', 'to mitigate a risk', 'On the strength of these findings,'],
    model:
      'Subject: Recommendation to adopt a shared project management tool. At present, our teams manage their tasks by e-mail and spreadsheets, which leads to duplicated work and missed deadlines. A dedicated platform would allow us to streamline our workflow, monitor progress in real time and improve communication between departments. The initial outlay is estimated at 6,000 euros, with an annual subscription of 2,400 euros thereafter. However, we expect to recoup this investment within a year, thanks to the time saved and a reduction in errors. There are, admittedly, risks: staff will need training, and some colleagues may be reluctant to change their habits. These can be mitigated by a gradual rollout starting with a pilot team. On the strength of these findings, I recommend that we launch a three-month trial in January and review the results before committing to a full contract.',
  },

  /* ---------------------------------- C2 ---------------------------------- */
  {
    id: 'w-c2-1',
    level: 'C2',
    title: 'Tribune',
    instruction: 'Rédigez une tribune de presse sur la place de l’intelligence artificielle dans l’éducation, avec une prise de position claire, au moins une inversion et une phrase clivée.',
    minWords: 150,
    hints: ['Hardly a week goes by without…', 'It is not… that…; it is…', 'Under no circumstances should…', 'Nor should we…', 'That said,', 'What is needed is…'],
    model:
      'Hardly a week goes by without a new announcement that artificial intelligence will revolutionise the classroom. Yet it is not technology itself that will determine whether pupils learn better; it is the way teachers and schools choose to use it. Under no circumstances should we allow a chatbot to replace the patient, human work of explaining, encouraging and correcting. Nor should we pretend that these tools are neutral, since they reproduce the biases of the data on which they are trained. That said, it would be short-sighted to ban them altogether. Used wisely, an assistant can offer tireless, personalised practice, freeing teachers to concentrate on what only they can do: inspiring curiosity. What is needed, therefore, is not blind enthusiasm but a clear framework, one that teaches children to question what a machine tells them rather than to copy it. Only then will artificial intelligence serve education instead of undermining it.',
  },
  {
    id: 'w-c2-2',
    level: 'C2',
    title: 'Récit avec idiomes',
    instruction: 'Racontez, dans un style vivant, une journée où tout a mal tourné, en employant au moins quatre expressions idiomatiques.',
    minWords: 150,
    hints: ['to wing it', 'to give up the ghost', 'to keep a stiff upper lip', 'to throw in the towel', 'a blessing in disguise', 'to make matters worse'],
    model:
      'It was one of those days when everything that could go wrong did go wrong. I overslept, missed my train by a whisker and arrived at the office with a face as long as a fiddle. To make matters worse, I had left my presentation on the kitchen table, so I had to wing it in front of the entire board. Halfway through, the projector gave up the ghost, and I could feel my cheeks burning. My manager, who normally keeps a stiff upper lip, could not help smiling. By lunchtime I was ready to throw in the towel, but a colleague dragged me out for a coffee and made me laugh until I forgot my troubles. Looking back, it was a blessing in disguise: the board remembered not the slides but the way I kept calm when the pressure was on, and they offered me the project the following Monday.',
  },
  {
    id: 'w-c2-3',
    level: 'C2',
    title: 'Et si tout avait été autre ?',
    instruction: 'Écrivez une réflexion personnelle sur un moment décisif de votre vie, en explorant ce qui aurait pu se passer autrement (conditionnels mixtes, I wish, it’s high time, as if).',
    minWords: 150,
    hints: ['If I had not…, I would not be…', 'Had I stayed…', 'I wish I had…', 'It is high time I…', 'as if I had always…', 'Were it not for…'],
    model:
      'If I had not taken that train to Edinburgh ten years ago, I would not be living here today, and my life would look very different. I had gone for a weekend, with no intention of staying, yet within a few hours I felt as if I had always belonged in the city. Had I stayed in Lyon, I would probably still be working in the same office and wondering what might have been. Sometimes I wish I had made the decision sooner, because I could have spared myself years of hesitation. It is high time I admitted that fear, not prudence, kept me there for so long. Still, I try not to dwell on the past. Were it not for that detour, I would never have met the people who have become my closest friends, and I would not have learned to see my own country from a distance. If I could advise my younger self, I would simply say: do not wait for the perfect moment, for it will never come.',
  },
  {
    id: 'w-c2-4',
    level: 'C2',
    title: 'Critique',
    instruction: 'Rédigez la critique d’un livre, d’un film ou d’une exposition que vous connaissez bien : résumé bref, points forts, réserves, recommandation, dans un registre soutenu.',
    minWords: 150,
    hints: ['Set in…, the novel…', 'at once… and…', 'Admittedly,', 'Nor are…', 'Nevertheless,', 'I would recommend it wholeheartedly to…'],
    model:
      'Set in a crumbling seaside hotel, Anna Marlowe’s second novel is a slow, atmospheric study of a family unable to speak about its past. The plot, though deliberately thin, unfolds with remarkable precision, and the author’s prose, at once spare and lyrical, is the book’s greatest strength. Particularly striking are the descriptions of the sea, which acts as a silent witness to every secret. Admittedly, the pace may test the patience of readers who expect a conventional thriller, and the final chapters feel somewhat rushed, as if the author had run out of room. Nor are the secondary characters fully developed, which is a pity given how vividly the sisters are drawn. Nevertheless, these reservations are minor beside the novel’s achievement: it lingers in the mind long after the last page. I would recommend it wholeheartedly to anyone who values style over spectacle, and who is prepared to read between the lines.',
  },
];
