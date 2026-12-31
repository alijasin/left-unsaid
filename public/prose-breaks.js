// Reviewed clause boundaries in The Merchant of Venice.
// Match words rather than offsets: the source text and saved anchors never change.
export const proseBreaks = [
  { opening: 'His reasons are as two grains of wheat', before: ['you shall seek all day'] },
  { opening: 'The brain may devise laws for the blood', before: ['such a hare is madness'] },
  { opening: 'I may neither choose who I would', before: ['so is the will of a living daughter'] },
  { opening: 'But ships are but boards, sailors but men', before: ['there be land-rats'] },
  { opening: 'Therefore the lott’ry that he hath devised', before: ['whereof who chooses', 'will no doubt'] },
  { opening: 'You know I say nothing to him,', before: ['he hath neither Latin', 'and you will come'] },
  { opening: 'Very vilely in the morning', before: ['when he is best'] },
  { opening: 'They have acquainted me with their determinations', before: ['which is indeed', 'unless you may be won'] },
  { opening: 'Well, my conscience, hanging about the neck', before: ['—or rather', '—well, my conscience'] },
  { opening: 'Certainly the Jew is the very devil incarnation,', before: ['and, in my conscience'] },
  { opening: 'To be ruled by my conscience,', before: ['and, to run away'] },
  { opening: 'Talk not of Master Launcelet, father,', before: ['according to Fates', 'is indeed deceased'] },
  { opening: 'In very brief, the suit is impertinent to myself,', before: ['and though I say it'] },
  { opening: 'Well, if any man in Italy have a fairer table', before: ['go to, here’s a simple line of life'] },
  { opening: 'I will not say you shall see a masque,', before: ['then it was not', 'falling out that year'] },
  { opening: 'Why, yet it lives there unchecked', before: ['the Goodwins', 'where the carcasses'] },
  { opening: 'The thief gone with so much,', before: ['and no satisfaction', 'no sighs but'] },
  { opening: 'Sweet Bassanio, my ships have all miscarried,', before: ['my bond to the Jew', 'all debts are clear’d'] },
  { opening: 'He tells me flatly there’s no mercy', before: ['and he says'] },
  { opening: 'He is furnished with my opinion,', before: ['comes with him'] },
  { opening: 'Therefore, for fear of the worst,', before: ['for if the devil'] },
  { opening: 'Turn up on your right hand at the next turning,', before: ['marry, at the very next turning'] },
  { opening: 'But it is true, without any slips of prolixity', before: ['that the good Antonio'] },
];

// Verse and letter lines recorded in the retained Austen editions. The joining spaces are already in the source text.
export const novelSourceLines = new Map([
  ["My first doth affliction denote,","Which my second is destin’d to feel","And my whole is the best antidote","That affliction to soften and heal.—"],
  ["My first displays the wealth and pomp of kings,","Lords of the earth! their luxury and ease.","Another view of man, my second brings,","Behold him there, the monarch of the seas!"],
  ["But ah! united, what reverse we have!","Man’s boasted power and freedom, all are flown;","Lord of the earth and sea, he bends a slave,","And woman, lovely woman, reigns alone."],
  ["Thy ready wit the word will soon supply,","May its approval beam in that soft eye!"],
  ["My first displays the wealth and pomp of kings,","Lords of the earth! their luxury and ease."],
  ["But ah! united, (courtship, you know,) what reverse we have!","Man’s boasted power and freedom, all are flown.","Lord of the earth and sea, he bends a slave,","And woman, lovely woman, reigns alone."],
  ["Kitty, a fair but frozen maid,","Kindled a flame I yet deplore,","The hood-wink’d boy I called to aid,","Though of his near approach afraid,","So fatal to my suit before."],
  ["“Yours ever,","“A. W.”"],
  ["“Trifles light as air,","“Are, to the jealous, confirmation strong,","“As proofs of Holy Writ.”"],
  ["“The poor beetle, which we tread upon,","“In corporal sufferance feels a pang as great","“As when a giant dies.”"],
  ["“I am, dear Madam,","“Your most obedient","“humble servant,","“JOHN WILLOUGHBY.”"],
].map(lines => [lines.join(' '), lines]));
