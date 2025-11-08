const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, {
  pingTimeout: 30000,
});

app.use(express.static('public'));

let currentQuestion = 0;
let teamScores = { A: 0, B: 0, C: 0, D: 0 };
let playerStreaks = {};
let playerAnswers = {};
let playerCanSteal = {};
let teamPlayers = { A: [], B: [], C: [], D: [] };
let totalPlayers = 0;
let gameStarted = false;
let answerTimer = null;
const QUESTION_DURATION = 10000;

const questions = [
  { question: "ไต้หวันมีพื้นที่เท่าไหร่?", choices: ["ก.36,195ตารางกิโลเมตร", "ข.35,196ตารางกิโลเมตร", "ค.36,197ตารางกิโลเมตร"], answer: "ค.36,197ตารางกิโลเมตร" , image: "/images/129926.jpg" },
  { question: "หมู่เกาะรอบนอกของไต้หวันมีอะไรบ้าง?", choices: ["ก. หมู่เกาะเพิงหู หมู่เกาะผิงตง หมู่เกาะฟิจิ หมู่เกาะมัลตา", "ข. หมู่เกาะจินเหมิน หมู่เกาะมาลายู หมู่เกาะเขียว หมู่เกาะฮอนชู", "ค. หมู่เกาะเพิงหู หมู่เกาะจินเหมิน หมู่เกาะหมาจู่ เกาะเขียว เกาะหลานหยู"], answer: "ค. หมู่เกาะเพิงหู หมู่เกาะจินเหมิน หมู่เกาะหมาจู่ เกาะเขียว เกาะหลานหยู" },
  { question: "ทิศเหนือของไต้หวันใกล้กับอะไร ?", choices: ["ก. หมู่เกาะบาหลี มหาสมุทรอินเดีย", "ข. หมู่เกาะรยูคิว ทะเลจีนตะวันออก", "ค. เกาะซิซิลี ทะเลแคริเบียน"], answer: "ข. หมู่เกาะรยูคิว ทะเลจีนตะวันออก" },
  { question: "ทิศตะวันตกของไต้หวันและจีนแผ่นดินใหญ่ถูกคั่นด้วยอะไร?", choices: ["ก. ช่องแคบมะละกา", "ข. ช่องแคบบอสบอรัส", "ค. ช่องแคบไต้หวัน"], answer: "ค. ช่องแคบไต้หวัน" },
  { question: "ฤดูใบไม้ร่วงของไต้หวันมีอากาศเป็นอย่างไรและมีโอกาสเกิดอะไร?", choices: ["ก. อากาศร้อนชื้นมีโอกาสเกิดไต้ฝุ่น", "ข. อากาศหนาวเย็นมีโอกาสเกิดไต้ฝุ่น", "ค. อากาศร้อนจัดมีโอกาสเกิดมรสุม"], answer: "ก. อากาศร้อนชื้นมีโอกาสเกิดไต้ฝุ่น" },
  { question: "ฤดูใบไม้ผลิของไต้หวันเกิดช่วงเดือนอะไร", choices: ["ก. เดือนมีนาคม-พฤษภาคม", "ข. มิถุนายน-ตุลาคม", "ค. พฤศจิกายน-มีนาคม"], answer: "ก. เดือนมีนาคม-พฤษภาคม" },
  { question: "ฝนจะตกชุกในช่วงอะไร?", choices: ["ก. ฤดูร้อนและมรสุม", "ข. ฤดูหนาวและมรสุม.", "ค. ฤดูใบไม้ผลิและมรสุม"], answer: "ก. ฤดูร้อนและมรสุม" },
  { question: "ไต้หวันได้รับอิทธิพลจากประเทศอะไร?", choices: ["ก. อิทธิพลตะวันตกและประเทศไทย", "ข. อิทธิพลตะวันตกและประเทศญี่ปุ่น", "ค. อิทธิพลตะวันออกและประเทศเกาหลี"], answer: "ข. อิทธิพลตะวันตกและประเทศญี่ปุ่น" },
  { question: "ไต้หวันใช้ภาษาอะไรบ้าง?", choices: ["ก. จีนแต้จิ๋ว จีนฮกเกี้ยน", "ข. จีนกลาง ภาษาหมิ่นใต้และภาษาจีนแคะ", "ค. จีนกวางตุ้ง อังกฤษ"], answer: "ข. จีนกลาง ภาษาหมิ่นใต้และภาษาจีนแคะ" },
  { question: "ภูเขาสูงที่พาดยาวระหว่างเหนือ-ใต้มีชื่อว่าอะไร?", choices: ["ก. เทือกเขาเซ็นทรัล", "ข. เทือกเขาบันทัด", "ค. เทือกเขาทอรัส"], answer: "ก. เทือกเขาเซ็นทรัล" },
  { question: "ภูเขาสูงของใต้หวันครอบคลุมอัตราส่วนเท่าไหร่?", choices: ["ก. 3ใน4ของพื้นที่", "ข. 2ใน3ของพื้นที่", "ค. 1ใน3ของพื้นที่"], answer: "ข. 2ใน3ของพื้นที่" },
  { question: "ทางตะวันตกของไต้หวันใช้ทำอะไร?", choices: ["ก. ใช้ทำเกษตรและตั้งเมืองใหญ่", "ข. จีนใต้", "ค. แคริบเบียน"], answer: "ก. ใช้ทำเกษตรและตั้งเมืองใหญ่" },
  { question: "ยอดเขาที่สูงที่สุดของไต้หวันชื่ออะไรและสูงเท่าไหร่", choices: ["ก. ยอดเขาเอเวอเรส สูง8,848เมตร", "ข. ยอดเขาหยู่ซัน สูง3,952เมตร", "ค. ยอดเขาคิลลิมันจาโร สูง4095.2เมตร"], answer: "ข. ยอดเขาหยู่ซัน สูง3,952เมตร" },
  { question: "แม่น้ำของไต้หวันมีลักษณะยังไงและเพราะอะไรถึงเป็นแบบนั้น?", choices: ["ก. แม่น้ำสั้นและไหลเชี่ยว เพราะเกาะมีภูเขาสูงและอยู่ใกล้ทะเล", "ข. แม่น้ำยาวเพราะภูเขาอยู่ไกลจากทะเล", "ค. แม่น้ำสั้นและนิ่ง เพราะภูเขาไม่สูงและอยู่ไกลจากทะเล"], answer: "ก. แม่น้ำสั้นและไหลเชี่ยว เพราะเกาะมีภูเขาสูงและอยู่ใกล้ทะเล" },
  { question: "ลักษณะชายฝั่งทางตะวันออกและตะวันตกต่างกันยังไง?", choices: ["ก. ตะวันออกเป็นชายฝั่งราบ ตะวันตกเป็นชายฝั่งชัน", "ข. ตะวันออกเป็นที่ราบ ตะวันตกเป็นหน้าผา", "ค. ตะวันออกเป็นชายฝั่งชันและหน้าผา ตะวันตกเป็นชายฝั่งราบ มีเมืองและท่าเรือ"], answer: "ค. ตะวันออกเป็นชายฝั่งชันและหน้าผา ตะวันตกเป็นชายฝั่งราบ มีเมืองและท่าเรือ" },
  
];


function allTeamsReady(teams, required = 1) {
  return Object.values(teams).every(players => players.length >= required);
}

function resetGame() {
  gameStarted = false;
  currentQuestion = 0;
  teamScores = { A: 0, B: 0, C: 0, D: 0 };
  teamPlayers = { A: [], B: [], C: [], D: [] };
}

io.on('connection', (socket) => {
  console.log("👥 ผู้เล่นเชื่อมต่อ:", socket.id);

  socket.on('joinTeam', (team) => {
    if (!teamPlayers[team]) {
      socket.emit('feedback', "ทีมไม่ถูกต้อง");
      return;
    }

    if (teamPlayers[team].length >= 1) {
      socket.emit('feedback', `❌ ทีม ${team} เต็มแล้ว กรุณาเลือกทีมอื่น ออกแล้วเข้าใหม่`);
      return;
    }

    socket.team = team;
    playerStreaks[socket.id] = 0;
    playerCanSteal[socket.id] = false;
    totalPlayers++;
    teamPlayers[team].push(socket.id);
    console.log(`✅ ผู้เล่น ${socket.id} เข้าทีม ${team}`);

    io.emit('scoreUpdate', teamScores);

    if (!gameStarted && allTeamsReady(teamPlayers)) {
      gameStarted = true;

      // 🔔 แจ้งให้ client แสดง scoreboard ก่อนเริ่มเกม
      io.emit('waitingStart');

      // ✅ รอ 5 วิแล้วค่อยเริ่มคำถามแรก
      setTimeout(() => {
        sendQuestion();
      }, 5000);
    } else {
      socket.emit('feedback', "⏳ รอให้ทุกทีมเข้าร่วมก่อน เกมจะเริ่มอัตโนมัติ warning:หากใช้มือถือโปรดขยายเอง ");
    }
  });

  socket.on('answer', (ans) => {
    if (playerAnswers[socket.id] !== undefined) return;
    playerAnswers[socket.id] = ans;
    socket.emit('feedback', "✅ คำตอบถูกบันทึกแล้ว...");
  });

  socket.on('stealTarget', (targetTeam) => {
    const attackerTeam = socket.team;
    if (!attackerTeam || targetTeam === attackerTeam) return;

    if (playerCanSteal[socket.id] && teamScores[targetTeam] > 0) {
      teamScores[targetTeam]--;
      playerStreaks[socket.id] = 0;
      playerCanSteal[socket.id] = false;
      io.emit('scoreUpdate', teamScores);
      socket.emit('feedback', `💥 คุณลบคะแนนทีม ${targetTeam} ได้สำเร็จ!`);
    } else {
      socket.emit('feedback', `❌ คุณยังไม่มีสิทธิ์ตัดคะแนน หรือคะแนนทีมเป้าหมายเป็น 0`);
    }
  });

  socket.on('requestScore', () => {
    socket.emit('scoreUpdate', teamScores);
  });

  socket.on('disconnect', () => {
    delete playerStreaks[socket.id];
    delete playerCanSteal[socket.id];
    delete playerAnswers[socket.id];
    totalPlayers = Math.max(0, totalPlayers - 1);
    if (socket.team && teamPlayers[socket.team]) {
      teamPlayers[socket.team] = teamPlayers[socket.team].filter(id => id !== socket.id);
    }
  });
});

function sendQuestion() {
  if (currentQuestion < questions.length) {
    io.emit('countdown', 3);
    setTimeout(() => {
      playerAnswers = {};
      for (const socket of io.sockets.sockets.values()) {
        if (socket.team) {
          socket.emit('question', questions[currentQuestion]); // ✅ ส่งคำถามเต็มเฉพาะคนมีทีม
        } else {
          socket.emit('waitingOnly', currentQuestion + 1); // ✅ คนไม่มีทีม เห็นแค่ "ข้อนี้คือข้อที่ ..."
        }
      }
      clearTimeout(answerTimer);
      answerTimer = setTimeout(() => {
        processAnswers();
      }, QUESTION_DURATION);
    }, 3000);
  } else {
    io.emit('feedback', "🎉 เกมจบแล้วเย่!");
    resetGame();
  }
}


function processAnswers() {
  const correct = questions[currentQuestion].answer;
  const clients = Array.from(io.sockets.sockets.values());
  for (const socket of clients) {
    const ans = playerAnswers[socket.id];
    if (ans === undefined || ans === null) {
      socket.emit('feedback', "⏰ หมดเวลา! คุณไม่ได้ตอบคำถาม ลืมตอบรึเปล่า?");
      socket.emit('revealAnswer', correct);
      playerStreaks[socket.id] = 0;
    } else if (ans === correct) {
      teamScores[socket.team]++;
      playerStreaks[socket.id]++;
      if (playerStreaks[socket.id] === 3) {
        playerCanSteal[socket.id] = true;
        socket.emit('unlockSteal');
        playerStreaks[socket.id] = 0;
      }
      socket.emit('feedback', "✅ ถูกต้องแล้ว!");
      socket.emit('revealAnswer', correct);
    } else {
      playerStreaks[socket.id] = 0;
      socket.emit('feedback', "❌ ผิด ไว้รอบหน้านะ!");
      socket.emit('revealAnswer', correct);
    }
  }
  io.emit('scoreUpdate', teamScores);
  currentQuestion++;
  setTimeout(() => {
      io.emit('feedback', '⏳ เตรียมตัวพบกับคำถามข้อถัดไป...');
      sendQuestion();
    }, 7000);
}

http.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
