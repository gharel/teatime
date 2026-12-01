/* ------------------------------------------------------------------
 * Phrasal verbs courants, classés par niveau et par particule.
 * L’exemple contient la particule une seule fois, comme mot entier,
 * pour pouvoir proposer un exercice « trouvez la particule ».
 * ------------------------------------------------------------------ */

export const PARTICLES = ['up', 'down', 'out', 'off', 'on', 'in', 'over', 'back', 'away', 'after', 'into', 'through', 'around', 'for'] as const;
export type Particle = (typeof PARTICLES)[number];

export interface PhrasalVerb {
  verb: string; // forme de base avec sa particule : 'look after'
  particle: Particle;
  fr: string;
  example: string;
  level: 'A2' | 'B1' | 'B2' | 'C1';
}

export const PHRASAL_VERBS: PhrasalVerb[] = [
  /* ---------------------------------- A2 ---------------------------------- */
  { verb: 'wake up', particle: 'up', fr: 'se réveiller', example: 'I wake up at seven every morning.', level: 'A2' },
  { verb: 'sit down', particle: 'down', fr: 's’asseoir', example: 'Please sit down and make yourself comfortable.', level: 'A2' },
  { verb: 'turn on', particle: 'on', fr: 'allumer, mettre en marche', example: 'Can you turn on the light, please?', level: 'A2' },
  { verb: 'turn off', particle: 'off', fr: 'éteindre, arrêter', example: 'Please turn off your phone during the film.', level: 'A2' },
  { verb: 'come in', particle: 'in', fr: 'entrer', example: 'Come in and take a seat.', level: 'A2' },
  { verb: 'go out', particle: 'out', fr: 'sortir', example: 'We often go out on Friday nights.', level: 'A2' },
  { verb: 'come back', particle: 'back', fr: 'revenir', example: 'I will come back at six.', level: 'A2' },
  { verb: 'look for', particle: 'for', fr: 'chercher', example: 'I am looking for my keys.', level: 'A2' },
  { verb: 'throw away', particle: 'away', fr: 'jeter', example: 'Do not throw away that old box.', level: 'A2' },
  { verb: 'take off', particle: 'off', fr: 'enlever (un vêtement), décoller', example: 'Take off your coat and stay a while.', level: 'A2' },
  { verb: 'stand up', particle: 'up', fr: 'se lever, se mettre debout', example: 'Everyone stood up when the teacher came in.', level: 'A2' },
  { verb: 'find out', particle: 'out', fr: 'découvrir, se renseigner', example: 'I want to find out the answer.', level: 'A2' },

  /* ---------------------------------- B1 ---------------------------------- */
  { verb: 'give up', particle: 'up', fr: 'abandonner, arrêter', example: 'She gave up smoking last year.', level: 'B1' },
  { verb: 'look after', particle: 'after', fr: 's’occuper de, garder', example: 'Could you look after my cat this weekend?', level: 'B1' },
  { verb: 'get on', particle: 'on', fr: 's’entendre (avec), progresser', example: 'I get on well with my new colleagues.', level: 'B1' },
  { verb: 'carry on', particle: 'on', fr: 'continuer', example: 'Please carry on, I am listening.', level: 'B1' },
  { verb: 'run out', particle: 'out', fr: 'manquer de, être épuisé', example: 'We ran out of milk this morning.', level: 'B1' },
  { verb: 'set up', particle: 'up', fr: 'créer, installer, mettre en place', example: 'They set up their own company in 2019.', level: 'B1' },
  { verb: 'break down', particle: 'down', fr: 'tomber en panne', example: 'Our car broke down on the motorway.', level: 'B1' },
  { verb: 'fill in', particle: 'in', fr: 'remplir (un formulaire)', example: 'Please fill in this form.', level: 'B1' },
  { verb: 'go through', particle: 'through', fr: 'examiner, traverser, subir', example: 'Let us go through the report together.', level: 'B1' },
  { verb: 'look into', particle: 'into', fr: 'enquêter sur, examiner', example: 'The police are looking into the case.', level: 'B1' },
  { verb: 'turn down', particle: 'down', fr: 'refuser, baisser (le volume)', example: 'He turned down the job offer.', level: 'B1' },
  { verb: 'apply for', particle: 'for', fr: 'postuler à, faire une demande de', example: 'She applied for a job at the museum.', level: 'B1' },

  /* ---------------------------------- B2 ---------------------------------- */
  { verb: 'put off', particle: 'off', fr: 'reporter, repousser', example: 'We had to put off the meeting until Friday.', level: 'B2' },
  { verb: 'bring up', particle: 'up', fr: 'évoquer, élever (un enfant)', example: 'She brought up the subject at dinner.', level: 'B2' },
  { verb: 'turn up', particle: 'up', fr: 'se présenter, arriver, apparaître', example: 'He turned up an hour late.', level: 'B2' },
  { verb: 'call off', particle: 'off', fr: 'annuler', example: 'They called off the match because of rain.', level: 'B2' },
  { verb: 'take over', particle: 'over', fr: 'reprendre, prendre la relève', example: 'She will take over the department in June.', level: 'B2' },
  { verb: 'get over', particle: 'over', fr: 'se remettre de, surmonter', example: 'It took him months to get over the flu.', level: 'B2' },
  { verb: 'hand in', particle: 'in', fr: 'remettre, rendre (un devoir)', example: 'Students must hand in their essays by Monday.', level: 'B2' },
  { verb: 'sort out', particle: 'out', fr: 'régler, trier, résoudre', example: 'I will sort out the problem tomorrow.', level: 'B2' },
  { verb: 'get back', particle: 'back', fr: 'recontacter, revenir, récupérer', example: 'I will get back to you tomorrow.', level: 'B2' },
  { verb: 'pass away', particle: 'away', fr: 'décéder, s’éteindre', example: 'Her grandfather passed away last spring.', level: 'B2' },
  { verb: 'look over', particle: 'over', fr: 'relire, examiner rapidement', example: 'Can you look over my report before Friday?', level: 'B2' },
  { verb: 'run into', particle: 'into', fr: 'croiser par hasard, rencontrer', example: 'I ran into an old friend yesterday.', level: 'B2' },

  /* ---------------------------------- C1 ---------------------------------- */
  { verb: 'pull off', particle: 'off', fr: 'réussir (un exploit), mener à bien', example: 'Nobody thought she could pull off such a deal.', level: 'C1' },
  { verb: 'phase out', particle: 'out', fr: 'supprimer progressivement', example: 'The city will phase out diesel buses by 2030.', level: 'C1' },
  { verb: 'fall through', particle: 'through', fr: 'échouer, tomber à l’eau', example: 'Our holiday plans fell through at the last minute.', level: 'C1' },
  { verb: 'see through', particle: 'through', fr: 'percer à jour, ne pas se laisser duper par', example: 'I could see through his excuse immediately.', level: 'C1' },
  { verb: 'come around', particle: 'around', fr: 'se raviser, changer d’avis, passer chez quelqu’un', example: 'He will come around once he hears the facts.', level: 'C1' },
  { verb: 'get around', particle: 'around', fr: 'contourner, circuler', example: 'Some firms find ways to get around the rules.', level: 'C1' },
  { verb: 'stand for', particle: 'for', fr: 'signifier, représenter, défendre', example: 'What does the abbreviation NGO stand for?', level: 'C1' },
  { verb: 'account for', particle: 'for', fr: 'expliquer, représenter (une part)', example: 'Rising prices account for most of the increase.', level: 'C1' },
  { verb: 'wear off', particle: 'off', fr: 's’estomper, se dissiper', example: 'The effects of the medicine wore off quickly.', level: 'C1' },
  { verb: 'dwell on', particle: 'on', fr: 's’attarder sur, ressasser', example: 'There is no point in dwelling on the past.', level: 'C1' },
  { verb: 'clamp down', particle: 'down', fr: 'sévir, durcir la répression', example: 'The government plans to clamp down on tax evasion.', level: 'C1' },
  { verb: 'hold back', particle: 'back', fr: 'retenir, se retenir', example: 'She held back her tears during the speech.', level: 'C1' },
];

/** L’exemple dont la particule est remplacée par « ___ ». */
export function particleGap(p: PhrasalVerb): string {
  return p.example.replace(new RegExp(`\\b${p.particle}\\b`, 'i'), '___');
}
