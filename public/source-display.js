// Display-only corrections for source editions with embedded labels or prose marked as verse.
// The source strings and their annotation offsets remain unchanged.
const speakers={
  "antigone": {
    "part-5/44": [
      "SECOND MESSENGER"
    ],
    "part-5/46": [
      "SECOND MESSENGER"
    ],
    "part-5/52": [
      "SECOND MESSENGER"
    ],
    "part-5/55": [
      "SECOND MESSENGER"
    ],
    "part-5/57": [
      "SECOND MESSENGER"
    ]
  },
  "tamburlaine-part-one": {
    "part-21/24": [
      "THERIDAMAS"
    ]
  },
  "tamburlaine-part-two": {
    "part-5/7": [
      "TAMBURLAINE"
    ],
    "part-18/16": [
      "CALYPHAS"
    ],
    "part-18/25": [
      "TAMBURLAINE"
    ],
    "part-20/14": [
      "TAMBURLAINE"
    ],
    "part-20/17": [
      "TAMBURLAINE"
    ],
    "part-22/20": [
      "GOVERNOR OF BABYLON"
    ],
    "part-22/29": [
      "TAMBURLAINE"
    ],
    "part-22/37": [
      "KING OF TREBIZON"
    ],
    "part-22/43": [
      "AMYRAS"
    ],
    "part-22/53": [
      "TECHELLES"
    ],
    "part-24/10": [
      "TECHELLES"
    ]
  },
  "the-jew-of-malta": {
    "part-2/171": [
      "FRIAR BARNARDINE"
    ],
    "part-3/21": [
      "MARTIN DEL BOSCO"
    ],
    "part-3/36": [
      "FIRST OFFICER"
    ],
    "part-5/33": [
      "FRIAR BARNARDINE"
    ]
  }
};
const overrides={
  "brand": {
    "part-3/305": {
      "direction": true,
      "opening": "Agnes comes out with a cloak"
    }
  },
  "peer-gynt": {
    "part-1/226": {
      "direction": true,
      "opening": "The farm-place at Hegstad"
    },
    "part-2/185": {
      "direction": true,
      "opening": "The Royal Hall of the King"
    },
    "part-5/123": {
      "direction": true,
      "opening": "Close under the land"
    }
  },
  "the-duchess-of-padua": {
    "part-1/14": {
      "verse": false,
      "opening": "Why, yes! It is a month ago"
    },
    "part-1/26": {
      "verse": false,
      "opening": "It is that now, and your man"
    },
    "part-1/27": {
      "verse": false,
      "opening": "Well, I suppose you are right"
    },
    "part-1/177": {
      "verse": false,
      "opening": "Come, Guido, I have been beforehand"
    },
    "part-4/26": {
      "verse": false,
      "opening": "Marry, it is time you should ask"
    }
  }
};
export function sourceSpeakerMarks(slug,scene,block,text){
 const labels=speakers[slug]?.[scene+'/'+block]||[];
 return labels.flatMap(speaker=>{
  const label=speaker+'.',start=text.indexOf(label);
  if(start<0||text.indexOf(label,start+label.length)>=0)return [];
  return [{speaker,start,end:start+label.length}];
 }).sort((a,b)=>a.start-b.start);
}
export function sourceDisplayOverride(slug,scene,block,text){
 const rule=overrides[slug]?.[scene+'/'+block];
 return rule&&text.startsWith(rule.opening)?rule:null;
}
export function sourceDisplayRules(){return {speakers,overrides};}
