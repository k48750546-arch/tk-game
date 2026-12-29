
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="screen-orientation" content="landscape">
  <title>PIXEL ADVENTURE</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="game-container">
    <header class="header">
      <div class="logo">PIXEL ADVENTURE</div>
      <div class="subtitle">SPACE TO JUMP!</div>
    </header>

    <section class="game-wrapper">
      <canvas id="gameCanvas" width="960" height="540">
        Canvasに対応したブラウザを使用してください。
      </canvas>

      <div class="controls">
        <span>SPACE</span>
        <span>JUMP</span>
      </div>
    </section>

    <footer>
      <p>SPACE KEY : JUMP / RESTART</p>
      <p>Collect coins and avoid obstacles!</p>
    </footer>
  </main>

  <script src="game.js"></script>
</body>
</html>
