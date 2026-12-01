import './style.css'

document.querySelector('#app').innerHTML = `
  <main class="game">
    <nav class="navbar">
      <div class="brand">RAGE<span>ARENA</span></div>
      <div class="nav-links">
        <a href="#home">HOME</a>
        <a href="#modes">GAME MODES</a>
        <a href="#fighters">FIGHTERS</a>
      </div>
      <div class="version">ARCADE EDITION <span>V1.0</span></div>
    </nav>

    <section class="hero" id="home">
      <div class="hero-content">
        <div class="eyebrow"><span></span> THE ULTIMATE FIGHTING EXPERIENCE</div>
        <h1>ENTER THE<br><span>RAGE</span> ARENA</h1>
        <p>Two warriors. One battlefield. No mercy.<br>
        Choose your fighter and prove your strength.</p>

        <div class="actions">
          <button class="primary" id="play">START FIGHTING <span>▶</span></button>
          <button class="secondary" id="how">HOW TO PLAY</button>
        </div>

        <div class="stats">
          <div><strong>2D</strong><small>ARCADE COMBAT</small></div>
          <div><strong>2</strong><small>FIGHTERS</small></div>
          <div><strong>∞</strong><small>RIVALRIES</small></div>
        </div>
      </div>

      <div class="fighter-stage">
        <div class="sun"></div>
        <div class="city city-back"></div>
        <div class="city city-front"></div>
        <div class="fighter fighter-one">
          <div class="head"></div><div class="body"></div>
          <div class="arm arm-one"></div><div class="arm arm-two"></div>
          <div class="leg leg-one"></div><div class="leg leg-two"></div>
        </div>
        <div class="fighter fighter-two">
          <div class="head"></div><div class="body"></div>
          <div class="arm arm-one"></div><div class="arm arm-two"></div>
          <div class="leg leg-one"></div><div class="leg leg-two"></div>
        </div>
        <div class="versus">VS</div>
        <div class="stage-label">TOKYO NIGHT DISTRICT <span>STAGE 01</span></div>
      </div>
    </section>

    <section class="modes" id="modes">
      <div class="section-heading">
        <span>SELECT YOUR BATTLE</span>
        <h2>CHOOSE YOUR <b>MODE</b></h2>
      </div>
      <div class="mode-cards">
        <article class="mode-card" id="pvp">
          <div class="mode-number">01 / LOCAL MULTIPLAYER</div>
          <div class="mode-icon">⚔</div>
          <h3>PLAYER VS PLAYER</h3>
          <p>Challenge a friend. Fight head-to-head on the same keyboard.</p>
          <button>SELECT MODE ↗</button>
        </article>
        <article class="mode-card" id="cpu">
          <div class="mode-number">02 / ARCADE CHALLENGE</div>
          <div class="mode-icon">◈</div>
          <h3>PLAYER VS CPU</h3>
          <p>Face an AI opponent and fight your way to victory.</p>
          <button>SELECT MODE ↗</button>
        </article>
      </div>
    </section>

    <footer>RAGE ARENA <span>BUILT FOR THE FIGHT</span> © 2026</footer>
  </main>

  <div class="modal hidden" id="modal">
    <div class="modal-box">
      <button class="close" id="close">✕</button>
      <div class="eyebrow">RAGE ARENA / GAME SETUP</div>
      <h2 id="modal-title">SELECT YOUR MODE</h2>
      <p id="modal-text">Choose how you want to enter the arena.</p>
      <button class="primary" id="continue">CONTINUE →</button>
    </div>
  </div>
`

const modal = document.querySelector('#modal')
const title = document.querySelector('#modal-title')
const description = document.querySelector('#modal-text')

function openModal(mode) {
  title.textContent = mode
  description.textContent = mode === 'HOW TO PLAY'
    ? 'Player 1: A / D to move, W to jump, F to punch, G to kick. Player 2: Arrow keys to move, Up to jump, K to punch, L to kick. Combat mechanics will be added in the next stage.'
    : mode === 'PLAYER VS PLAYER'
    ? 'Local two-player mode selected. Character selection and combat are coming next.'
    : mode === 'PLAYER VS CPU'
    ? 'Arcade CPU mode selected. AI opponent and difficulty settings are coming next.'
    : 'Choose your fighters and prepare for battle. Character selection is coming next.'
  modal.classList.remove('hidden')
}

document.querySelector('#play').addEventListener('click', () => openModal('START FIGHTING'))
document.querySelector('#how').addEventListener('click', () => openModal('HOW TO PLAY'))
document.querySelector('#pvp').addEventListener('click', () => openModal('PLAYER VS PLAYER'))
document.querySelector('#cpu').addEventListener('click', () => openModal('PLAYER VS CPU'))
document.querySelector('#close').addEventListener('click', () => modal.classList.add('hidden'))
document.querySelector('#continue').addEventListener('click', () => {
  description.textContent = 'This is the frontend preview. The actual fighting system will be implemented next.'
})
