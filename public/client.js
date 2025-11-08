const socket = io();
let myTeam = '';
let canSteal = false;
let timerInterval;
const TIME_LIMIT = 15;
let currentQuestionNumber = 0;

function joinTeam(team) {
  myTeam = team;
  socket.emit('joinTeam', team);

  // ซ่อนหน้าจอเลือกทีม
  document.getElementById('joinScreen').style.display = 'none';

  // แสดงหน้าจอเกม
  document.getElementById('gameScreen').style.display = 'block';

  // ซ่อน scoreboard สำหรับคนที่ยังไม่ได้เลือกทีม
  document.getElementById('waitingScoreBoard').style.display = 'none';
}

socket.on('question', data => {
  console.log("📥 รับคำถาม:", data);
  currentQuestionNumber++;

  const questionText = document.getElementById('questionText');
  const img = document.getElementById('questionImage');
  const answersDiv = document.getElementById('answers');
  const result = document.getElementById('result');
  const timer = document.getElementById('timer');
  const waitingBoard = document.getElementById('waitingScoreBoard');
  const gameScreen = document.getElementById('gameScreen');

  if (!myTeam) {
    // ✅ แสดงแค่หมายเลขข้อ
    questionText.textContent = `ข้อนี้คือข้อที่ ${currentQuestionNumber}`;
    img.style.display = 'none';
    answersDiv.innerHTML = '';
    timer.textContent = '';
    result.textContent = '';

    // ✅ แสดงเฉพาะ waiting scoreboard
    document.getElementById('gameScreen').style.display = 'none';
    document.getElementById('waitingScoreBoard').style.display = 'block';
    return;
  }

  // ✅ แสดงหน้าจอเกม & ซ่อน scoreboard
  waitingBoard.style.display = 'none';
  gameScreen.style.display = 'block';

  questionText.textContent = `${currentQuestionNumber}. ${data.question}`;

  if (data.image) {
    img.src = data.image;
    img.style.display = 'block';
  } else {
    img.style.display = 'none';
  }

  answersDiv.innerHTML = '';
  data.choices.forEach(choice => {
    const btn = document.createElement('button');
    btn.textContent = choice;
    btn.onclick = () => submitAnswer(choice);
    answersDiv.appendChild(btn);
  });

  result.textContent = '';
  timer.textContent = `${TIME_LIMIT} วินาที`;
  startTimer(TIME_LIMIT);

  document.getElementById('stealBtn').style.display = 'none';
  document.getElementById('stealSelect').style.display = 'none';
});

function submitAnswer(choice) {
  clearInterval(timerInterval);
  socket.emit('answer', choice);
}

function startTimer(seconds) {
  let remaining = seconds;
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    remaining--;
    document.getElementById('timer').textContent = `${remaining} วินาที`;
    if (remaining <= 0) {
      clearInterval(timerInterval);
      document.getElementById('timer').textContent = 'หมดเวลา!';
      socket.emit('answer', null);
    }
  }, 1000);
}

socket.on('feedback', msg => {
  document.getElementById('result').textContent = msg;

  if (msg.includes('ทีม') && msg.includes('เต็มแล้ว')) {
    document.getElementById('waitingScoreBoard').style.display = 'block';
    document.getElementById('gameScreen').style.display = 'none';
    socket.emit('requestScore');
  }
});

socket.on('unlockSteal', () => {
  canSteal = true;
  document.getElementById('stealBtn').style.display = 'none';
  document.getElementById('stealSelect').style.display = 'block';
});

function stealTarget() {
  const selectedTeam = document.getElementById('targetTeam').value;
  socket.emit('stealTarget', selectedTeam);
  document.getElementById('stealSelect').style.display = 'none';
}

socket.on('scoreUpdate', scores => {
  const scoreBoard = document.getElementById('scoreBoard');
  if (scoreBoard) {
    scoreBoard.textContent =
      `คะแนน: ทีม A = ${scores.A}, ทีม B = ${scores.B}, ทีม C = ${scores.C}, ทีม D = ${scores.D}`;
  }

  const rankingList = document.getElementById('rankingList');
  if (rankingList) {
    const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    rankingList.innerHTML = sorted.map(
      ([team, score], idx) => `<li><strong>อันดับ ${idx + 1}</strong>: ทีม ${team} - ${score} คะแนน</li>`
    ).join('');
  }
});

socket.on('revealAnswer', (correctAnswer) => {
  const result = document.getElementById('result');
  result.innerHTML += `<br><strong>คำตอบที่ถูกต้องคือ:</strong> ${correctAnswer}`;
});

socket.on('waitingOnly', number => {
  currentQuestionNumber = number;

  const questionText = document.getElementById('questionText');
  const img = document.getElementById('questionImage');
  const answersDiv = document.getElementById('answers');
  const timer = document.getElementById('timer');
  const result = document.getElementById('result');

  questionText.textContent = `ข้อนี้คือข้อที่ ${number}`;
  img.style.display = 'none';
  answersDiv.innerHTML = '';
  timer.textContent = '';
  result.textContent = '';

  document.getElementById('gameScreen').style.display = 'none';
  document.getElementById('waitingScoreBoard').style.display = 'block';
});