// Opening library used for "book" detection in reviews and for the Openings trainer.
// side: the colour you practise as. notes: keyed by ply index (0 = White's first move).
window.OPENINGS = [
  {
    id: "italian", name: "Italian Game (Giuoco Pianissimo)", eco: "C50–C54", side: "w",
    moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7",
    ideas: [
      "Point your pieces at the centre and at f7, the square only Black's king defends.",
      "Build slowly with c3 and d3, then break with d3–d4 when you're ready.",
      "Typical plan: Re1, Nbd2–f1–g3, h3, and later a kingside push."
    ],
    notes: {
      0: "Take the centre and open lines for your queen and light-squared bishop.",
      2: "Develop with a threat: the knight attacks e5.",
      4: "The Italian bishop aims at f7.",
      6: "c3 prepares d4 and gives the bishop a retreat on b3 or c2.",
      8: "The quiet d3 supports e4 and keeps the tension. No rush.",
      10: "Castle early. The rook will go to e1.",
      13: "...a6 gives Black's bishop a retreat on a7.",
      14: "Tuck the bishop away before ...b5 or ...Na5 can chase it."
    }
  },
  {
    id: "ruy", name: "Ruy Lopez (Closed Spanish)", eco: "C84–C99", side: "w",
    moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3",
    ideas: [
      "Pressure the c6-knight, the piece that defends e5.",
      "Prepare d4 with c3 and h3, and only then fight for the centre.",
      "The bishop on b3 (and later c2) is a long-term attacker. Keep it."
    ],
    notes: {
      4: "The Spanish bishop hits the defender of e5.",
      5: "The Morphy Defence. Black asks the bishop a question at once.",
      6: "Keep the pressure. Bxc6 would be the Exchange Variation.",
      8: "Castling is safe: if ...Nxe4, then Re1 and d4 win the pawn back.",
      12: "The bishop returns to the a2–g8 diagonal, still aiming at f7.",
      14: "c3 prepares d4 and keeps a retreat square on c2.",
      16: "h3 stops ...Bg4 from pinning the f3-knight before you play d4."
    }
  },
  {
    id: "scotch", name: "Scotch Game", eco: "C45", side: "w",
    moves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4",
    ideas: [
      "Open the centre immediately with d4 instead of slow manoeuvring.",
      "Trade on c6 to give Black weak, doubled queenside pawns.",
      "Use your extra space: e5 and c4 push Black's pieces back."
    ],
    notes: {
      4: "Hit the centre straight away.",
      6: "Recapture in the centre. White now has more space.",
      8: "The Mieses Variation: trade knights to damage Black's pawn structure.",
      10: "Gain space and kick the f6-knight.",
      12: "Defend e5. Black's queen now blocks the f8-bishop.",
      14: "Kick the knight away from its central square."
    }
  },
  {
    id: "london", name: "London System", eco: "D02 / A46", side: "w",
    moves: "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3",
    ideas: [
      "Same setup almost every game: d4, Bf4, e3, Nf3, c3, Nbd2, Bd3.",
      "Get the dark-squared bishop out before e3 locks it in.",
      "Later plans: Ne5, Qf3 or Qe2, and a kingside attack toward h7."
    ],
    notes: {
      2: "Develop the bishop before e3 shuts it in. This is the London's key move.",
      4: "Start the pawn pyramid: e3, c3 and d4.",
      8: "c3 supports d4 and prepares Qb3 against b7.",
      12: "Answer ...Bd6 with Bg3 so that Black can't trade bishops on your terms.",
      14: "The bishop aims at h7, Black's castled king."
    }
  },
  {
    id: "qgd", name: "Queen's Gambit Declined", eco: "D30–D69", side: "b",
    moves: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5",
    ideas: [
      "Hold the d5 strong-point with ...e6 and develop calmly.",
      "Break the pin with ...Be7 and castle quickly.",
      "Free your position by trading pieces (...dxc4 and ...Nd5), then play ...e5 or ...c5."
    ],
    notes: {
      2: "The Queen's Gambit: White offers a flank pawn to deflect d5.",
      3: "Declined. Black keeps the strong point on d5.",
      6: "Pinning the knight adds pressure on d5.",
      7: "Unpin calmly, then castle.",
      11: "The knight supports ...e5 or ...c5 later.",
      13: "...c6 is solid and prepares ...dxc4 and ...Nd5.",
      15: "Capablanca's freeing idea: take on c4 now that White has spent a move on Bd3.",
      17: "...Nd5 trades pieces to ease Black's cramped position."
    }
  },
  {
    id: "qga", name: "Queen's Gambit Accepted", eco: "D20–D29", side: "b",
    moves: "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6",
    ideas: [
      "Take the c4-pawn but don't try to hang on to it.",
      "Use the time White spends winning it back to develop and hit d4 with ...c5.",
      "...a6 and ...b5 gain queenside space."
    ],
    notes: {
      3: "Black accepts the pawn. The aim is quick development, not keeping it.",
      4: "Nf3 stops ...e5.",
      6: "e3 opens the bishop's path to win back c4.",
      9: "Strike the centre at once.",
      11: "Prepares ...b5 to gain space with tempo on the bishop."
    }
  },
  {
    id: "najdorf", name: "Sicilian Defence: Najdorf", eco: "B90–B99", side: "b",
    moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2",
    ideas: [
      "The Sicilian makes the game unbalanced from move one. You play for a win.",
      "Swap your c-pawn for White's d-pawn, and you have the half-open c-file.",
      "...a6 is flexible: it controls b5 and prepares ...e5 or ...b5."
    ],
    notes: {
      1: "The Sicilian fights for d4 with a flank pawn.",
      5: "Black gives a wing pawn for a centre pawn and gets the half-open c-file.",
      9: "The Najdorf move. It covers b5 and keeps every option open.",
      10: "The English Attack setup: Be3, f3, Qd2, O-O-O, g4.",
      11: "Gain central space and kick the d4-knight.",
      13: "Develop with an eye on c4 and on the b3-knight."
    }
  },
  {
    id: "dragon", name: "Sicilian Defence: Dragon", eco: "B70–B79", side: "b",
    moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O",
    ideas: [
      "The g7-bishop is your best piece. Never trade it cheaply.",
      "Attack the white king down the c-file with ...Rc8, ...Ne5–c4 and ...b5.",
      "With kings castled on opposite sides, the attack that arrives first usually wins."
    ],
    notes: {
      9: "The fianchetto starts. The bishop will rake the long diagonal.",
      12: "The Yugoslav Attack: f3 stops ...Ng4 and prepares g4 and h4.",
      14: "Qd2 prepares Bh6 to trade the Dragon bishop.",
      16: "Bc4 stops ...d5 and aims at f7.",
      18: "Opposite-side castling. It's a race: White pushes h4–h5, Black uses the c-file."
    }
  },
  {
    id: "french", name: "French Defence: Advance", eco: "C02", side: "b",
    moves: "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2",
    ideas: [
      "Attack the base of White's pawn chain (d4) with ...c5, ...Nc6 and ...Qb6.",
      "Your light-squared bishop is often bad. Trade it, or bring it out via d7.",
      "Later, ...f6 hits the head of the chain."
    ],
    notes: {
      1: "Solid: you prepare ...d5 to challenge e4 with a pawn.",
      4: "The Advance: White takes space and cramps Black's kingside.",
      5: "Hit the base of the chain at once.",
      9: "Add pressure to d4 and b2.",
      10: "a3 prepares b4 to grab queenside space.",
      11: "Black locks the queenside and plans ...Na5–b3 or ...Bd7."
    }
  },
  {
    id: "caro", name: "Caro-Kann: Classical", eco: "B18–B19", side: "b",
    moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3",
    ideas: [
      "Like the French, but your light-squared bishop gets out before ...e6.",
      "Solid pawn structure, few weaknesses, and good endgames.",
      "Get the bishop to f5, then play ...e6, ...Ngf6 and ...Be7."
    ],
    notes: {
      1: "Prepare ...d5 without blocking your c8-bishop.",
      7: "Develop the 'problem' bishop before playing ...e6.",
      8: "White kicks the bishop with tempo.",
      10: "h4 threatens h5 to harass the bishop.",
      11: "Make a retreat square on h7.",
      15: "The bishop stays safe on h7, and White trades it to gain time."
    }
  },
  {
    id: "scandi", name: "Scandinavian Defence", eco: "B01", side: "b",
    moves: "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6",
    ideas: [
      "Challenge e4 on move one. White doesn't get a big centre.",
      "Put the queen on a5. It's safe there and pins the c3-knight.",
      "Then a simple setup: ...c6, ...Bf5, ...e6 and ...Nbd7."
    ],
    notes: {
      1: "Challenge e4 immediately.",
      3: "The queen comes out early, and Nc3 will gain a tempo on it.",
      5: "From a5 the queen pins the c3-knight and stays out of trouble.",
      9: "...c6 gives the queen a retreat and controls b5 and d5.",
      11: "Develop the bishop outside the pawn chain before ...e6."
    }
  },
  {
    id: "kid", name: "King's Indian Defence", eco: "E60–E99", side: "b",
    moves: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7",
    ideas: [
      "Let White build a big centre, then hit it with ...e5 or ...c5.",
      "Once the centre closes, you attack the kingside with ...f5–f4–g5.",
      "White attacks on the queenside. Speed matters more than material."
    ],
    notes: {
      3: "Fianchetto: let White take the centre, then strike back at it.",
      11: "The key break: ...e5 challenges d4.",
      14: "White closes the centre. Now White plays on the queenside and Black on the kingside.",
      15: "The knight heads toward the kingside to support ...f5."
    }
  },
  {
    id: "nimzo", name: "Nimzo-Indian Defence", eco: "E20–E59", side: "b",
    moves: "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6 Nf3 Bb7",
    ideas: [
      "Fight for e4 with pieces: the pin on c3 stops White from playing e4.",
      "You give up the bishop pair to gain time or to damage White's pawns.",
      "Fianchetto the queen's bishop to control e4 and the long diagonal."
    ],
    notes: {
      5: "Pin the knight. Black fights for e4 with pieces.",
      6: "Qc2 avoids doubled c-pawns after ...Bxc3.",
      9: "Black gives up the bishop pair to gain time and control e4.",
      11: "Fianchetto to control e4 and the long diagonal."
    }
  },
  {
    id: "slav", name: "Slav Defence", eco: "D10–D19", side: "b",
    moves: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O",
    ideas: [
      "Support d5 with a pawn and keep the c8-bishop free to develop.",
      "Taking on c4 is fine once White can't easily play e4.",
      "...Bf5, ...e6 and ...Bb4 give you smooth development."
    ],
    notes: {
      3: "Support d5 with a pawn and leave the c8-bishop free.",
      7: "Take c4 now that e4 isn't easy for White.",
      8: "White stops ...b5, which would hold on to the pawn.",
      9: "Develop the bishop outside the pawn chain."
    }
  },
  {
    id: "english", name: "English Opening", eco: "A20–A29", side: "w",
    moves: "c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6 O-O Be7",
    ideas: [
      "Control d5 from the flank. It's a reversed Sicilian with an extra tempo.",
      "The g2-bishop dominates the long diagonal.",
      "Typical plan: a3 and b4 to expand on the queenside."
    ],
    notes: {
      0: "Control d5 from the side.",
      4: "Fianchetto: the bishop will own the long diagonal.",
      6: "Trade off Black's centre pawn.",
      9: "The knight backs off the long diagonal and eyes c4."
    }
  },
  {
    id: "pirc", name: "Pirc Defence", eco: "B07–B09", side: "b",
    moves: "e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5",
    ideas: [
      "A hypermodern setup: let White build a centre, then attack it later.",
      "The g7-bishop is the key piece. Watch out for Be3–Qd2–Bh6.",
      "Queenside counterplay with ...c6, ...b5 and ...Nbd7."
    ],
    notes: {
      1: "Let White build a centre and attack it later.",
      6: "Be3 and Qd2 aim for Bh6 to trade Black's key bishop.",
      9: "Prepare ...b5 to expand on the queenside."
    }
  },
  {
    id: "vienna", name: "Vienna Gambit", eco: "C25–C29", side: "w",
    moves: "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3",
    ideas: [
      "Nc3 supports f4. Then open the f-file toward Black's king.",
      "A big pawn centre (e5 and d4) gives you space for a kingside attack.",
      "Aim your bishop and queen at h7 once Black castles."
    ],
    notes: {
      2: "Nc3 supports a later f4 push.",
      4: "The Vienna Gambit: open the f-file.",
      5: "Black's best reply is to strike back in the centre.",
      7: "The knight takes on e4 and gets a central outpost.",
      12: "Challenge the e4-knight and aim at h7."
    }
  },
  {
    id: "petrov", name: "Petrov Defence", eco: "C42", side: "b",
    moves: "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7",
    ideas: [
      "Counter-attack e4 instead of defending e5. The play is symmetrical and solid.",
      "Don't copy White blindly: after 3.Nxe5, play ...d6 first.",
      "Aim for quick development and equal endgames."
    ],
    notes: {
      3: "Counter-attack e4 instead of defending e5.",
      5: "Kick the knight first. 3...Nxe4? 4.Qe2 is bad for Black.",
      7: "Now Black wins the pawn back safely."
    }
  },
  {
    id: "kg", name: "King's Gambit Accepted", eco: "C33–C39", side: "w",
    moves: "e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6",
    ideas: [
      "Give a pawn to deflect e5 and open the f-file.",
      "Undermine Black's kingside pawns with h4.",
      "Play fast and attack. Every tempo counts."
    ],
    notes: {
      2: "Gambit a pawn to deflect e5 and open the f-file.",
      5: "Black tries to keep the extra pawn.",
      6: "Undermine Black's pawn chain.",
      8: "The Kieseritzky: the knight jumps to a strong central square."
    }
  },
  {
    id: "friedliver", name: "Two Knights: Fried Liver Attack", eco: "C57", side: "w",
    moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3",
    ideas: [
      "A trap line to know from both sides: Ng5 attacks f7 twice.",
      "After 5...Nxd5? the knight sacrifice on f7 drags Black's king into the open.",
      "As Black, avoid it with 5...Na5!, which attacks the c4-bishop."
    ],
    notes: {
      6: "Ng5 attacks f7 twice, with the knight and the bishop.",
      7: "Black has to block the bishop's line.",
      9: "A natural recapture, but the d5-knight becomes a target. 5...Na5! is better.",
      10: "The Fried Liver sacrifice drags the king out.",
      12: "Check plus pressure on d5. The king has to step forward to defend it.",
      14: "Pile up on the pinned knight. Black's king is stuck in the centre."
    }
  }
];
