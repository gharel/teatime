/* ------------------------------------------------------------------
 * Registres : anglais courant (informel) et soutenu (formel).
 * Les francophones ont tendance à choisir les mots d’origine latine,
 * trop formels à l’oral ; chaque paire donne l’équivalent naturel.
 * ------------------------------------------------------------------ */

export interface RegisterPair {
  informal: string;
  formal: string;
  fr: string; // sens en français
}

export const REGISTER_PAIRS: RegisterPair[] = [
  /* --------------------------------- Mots --------------------------------- */
  { informal: 'ask', formal: 'inquire', fr: 'demander, se renseigner' },
  { informal: 'buy', formal: 'purchase', fr: 'acheter' },
  { informal: 'help', formal: 'assist', fr: 'aider' },
  { informal: 'need', formal: 'require', fr: 'avoir besoin de' },
  { informal: 'get', formal: 'obtain', fr: 'obtenir' },
  { informal: 'enough', formal: 'sufficient', fr: 'suffisant' },
  { informal: 'start', formal: 'commence', fr: 'commencer' },
  { informal: 'tell', formal: 'inform', fr: 'informer, dire' },
  { informal: 'try', formal: 'attempt', fr: 'essayer, tenter' },
  { informal: 'show', formal: 'demonstrate', fr: 'montrer' },
  { informal: 'end', formal: 'terminate', fr: 'mettre fin à' },
  { informal: 'use', formal: 'utilise', fr: 'utiliser' },
  { informal: 'check', formal: 'verify', fr: 'vérifier' },
  { informal: 'keep', formal: 'retain', fr: 'garder, conserver' },
  { informal: 'choose', formal: 'select', fr: 'choisir' },
  { informal: 'finish', formal: 'complete', fr: 'terminer' },
  { informal: 'about', formal: 'approximately', fr: 'environ' },
  { informal: 'big', formal: 'substantial', fr: 'important, considérable' },
  { informal: 'also', formal: 'additionally', fr: 'de plus, en outre' },
  { informal: 'so', formal: 'therefore', fr: 'donc, par conséquent' },
  { informal: 'but', formal: 'however', fr: 'mais, cependant' },
  { informal: 'maybe', formal: 'perhaps', fr: 'peut-être' },
  { informal: 'give', formal: 'provide', fr: 'fournir, donner' },
  { informal: 'send', formal: 'forward', fr: 'transmettre, envoyer' },
  { informal: 'look at', formal: 'examine', fr: 'examiner, regarder' },
  { informal: 'find out', formal: 'ascertain', fr: 'découvrir, s’assurer de' },
  { informal: 'let', formal: 'permit', fr: 'permettre, laisser' },
  { informal: 'before', formal: 'prior to', fr: 'avant' },
  { informal: 'after', formal: 'subsequent to', fr: 'après' },
  { informal: 'ask for', formal: 'request', fr: 'demander (quelque chose)' },

  /* ------------------------------- Expressions ------------------------------- */
  { informal: 'Hi Tom,', formal: 'Dear Mr Smith,', fr: 'formule d’appel d’un message ou d’une lettre' },
  { informal: 'Thanks a lot!', formal: 'Thank you very much indeed.', fr: 'merci beaucoup' },
  { informal: 'Sorry!', formal: 'I apologise.', fr: 'pardon, je m’excuse' },
  { informal: 'Can you…?', formal: 'Could you possibly…?', fr: 'pouvez-vous… ? (demande polie)' },
  { informal: 'I want…', formal: 'I would like…', fr: 'je voudrais…' },
  { informal: 'See you!', formal: 'I look forward to seeing you.', fr: 'à bientôt' },
  { informal: 'Cheers!', formal: 'Yours sincerely,', fr: 'formule de fin d’un message ou d’une lettre' },
  { informal: 'What’s up?', formal: 'I hope you are well.', fr: 'comment vas-tu ? (formule d’entrée en matière)' },
  { informal: 'No problem.', formal: 'It was my pleasure.', fr: 'de rien, avec plaisir' },
  { informal: 'Sorry, I can’t come.', formal: 'Unfortunately, I am unable to attend.', fr: 'je suis désolé, je ne peux pas venir' },
];

export const REGISTER_SITUATIONS: { formal: string[]; informal: string[] } = {
  formal: [
    'Dans un e-mail à un client',
    'Dans une lettre de motivation',
    'Lors d’un entretien d’embauche',
    'Dans un courrier à l’administration',
    'Lors d’une réunion avec la direction',
    'Dans une réclamation écrite à une entreprise',
  ],
  informal: [
    'Dans un SMS à un ami',
    'Entre collègues, à la pause café',
    'Dans une conversation avec votre famille',
    'Dans un message sur les réseaux sociaux',
    'Lors d’une soirée entre amis',
    'Dans une messagerie instantanée avec un proche',
  ],
};
