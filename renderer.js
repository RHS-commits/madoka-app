// renderer.js - 前端互動、動畫、音訊驅動與 9 大情境口型同步換裝 + 橙路留聲機音樂系統

const SERVER_BASE = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) 
  ? window.location.origin 
  : 'http://127.0.0.1:3829';

// 安全解析音訊相對路徑與單次 URI 編碼（相容純文字、日文聲優名字與已百分比編碼字串）
function safeEncodeAudioPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  if (rawPath.startsWith('data:') || rawPath.startsWith('blob:')) return rawPath;
  try {
    const decoded = decodeURI(rawPath);
    return encodeURI(decoded);
  } catch (e) {
    return encodeURI(rawPath);
  }
}

// 持久化雙聲道音訊播放器（維持行動裝置手勢解鎖授權，確保換曲與連續語音不中斷）
const SILENT_WAV_DATA_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
const persistentVoiceAudio = new Audio();
persistentVoiceAudio.preload = 'auto';
persistentVoiceAudio.playsInline = true;

const persistentBgmAudio = new Audio();
persistentBgmAudio.preload = 'auto';
persistentBgmAudio.playsInline = true;

let voicePlayToken = 0;
let bgmPlayToken = 0;

// 行動裝置音訊解鎖器 (iOS Safari / Android Chrome 需首次觸碰解鎖持久化音訊通道)
let audioUnlocked = false;
function unlockMobileAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    if (!persistentVoiceAudio.getAttribute('src') && persistentVoiceAudio.paused) {
      persistentVoiceAudio.src = SILENT_WAV_DATA_URI;
      persistentVoiceAudio.play().then(() => {
        persistentVoiceAudio.pause();
      }).catch(() => {});
    }
    if (!persistentBgmAudio.getAttribute('src') && persistentBgmAudio.paused) {
      persistentBgmAudio.src = SILENT_WAV_DATA_URI;
      persistentBgmAudio.play().then(() => {
        persistentBgmAudio.pause();
      }).catch(() => {});
    }
  } catch (e) {}
}
window.addEventListener('touchstart', unlockMobileAudio, { passive: true });
window.addEventListener('touchend', unlockMobileAudio, { passive: true });
window.addEventListener('click', unlockMobileAudio, { passive: true });

const DEFAULT_COSTUMES = [
    {
      id: "pink_cardigan_video",
      name: "粉色外套・影片版",
      tag: "🎬 戀人互動",
      desc: "粉色針織外套，眨眼看你、俏皮微笑的十秒互動影片。",
      image: "assets/costumes/pink_cardigan_idle.webp",
      imageIdle: "assets/costumes/pink_cardigan_idle.webp",
      imageTalkHalf: "assets/costumes/pink_cardigan_idle.webp",
      imageTalkOpen: "assets/costumes/pink_cardigan_idle.webp",
      videoIdle: "assets/videos/costume_pink_cardigan_idle.mp4",
      timeHint: "午後／約會"
    },
    {
      id: "lace_pajama_video",
      name: "蕾絲睡衣・影片版",
      tag: "🎬 戀人互動",
      desc: "蕾絲睡衣，偷看、指鏡頭、假裝不滿再忍不住笑的十秒互動影片。",
      image: "assets/costumes/lace_pajama_idle.webp",
      imageIdle: "assets/costumes/lace_pajama_idle.webp",
      imageTalkHalf: "assets/costumes/lace_pajama_idle.webp",
      imageTalkOpen: "assets/costumes/lace_pajama_idle.webp",
      videoIdle: "assets/videos/costume_lace_pajama_idle.mp4",
      timeHint: "深夜私密"
    },

  {
    "id": "brown_video",
    "name": "棕色高領・影片版",
    "tag": "🎬 影片待機",
    "image": "assets/costumes/brown_video_idle.webp",
    "imageIdle": "assets/costumes/brown_video_idle.webp",
    "imageTalkHalf": "assets/costumes/brown_video_idle.webp",
    "imageTalkOpen": "assets/costumes/brown_video_idle.webp",
    "videoIdle": "assets/videos/costume_brown_idle.mp4",
    "timeHint": "全天",
    "reaction": "リンシ、見て。今日は動いてるわよ。\n（リンシ，你看，今天的我會動喔。）",
    "tts": "リンシ、見て。今日は動いてるわよ。"
  },
  {
    id: "uniform",
    name: "經典學生水手服",
    tag: "🏫 上學日常",
    image: "assets/costumes/uniform_idle.webp",
    imageIdle: "assets/costumes/uniform_idle.webp",
    imageTalkHalf: "assets/costumes/uniform_talk_half.webp",
    imageTalkOpen: "assets/costumes/uniform_talk_open.webp",
    timeHint: "07:00 - 11:30, 14:00 - 16:30",
    reaction: "制服に着替えたわ。これから学校よ、リンシ。一緒に行く？\n（換上學生制服了。接下來要去學校囉，リンシ。要一起走嗎？）",
    tts: "制服に着替えたわ。これから学校よ、リンシ。一緒に行く？"
  },
  {
    id: "cafe",
    name: "Abcb 咖啡廳圍裙",
    tag: "☕ 咖啡館打工",
    image: "assets/costumes/cafe_idle.webp",
    imageIdle: "assets/costumes/cafe_idle.webp",
    imageTalkHalf: "assets/costumes/cafe_talk_half.webp",
    imageTalkOpen: "assets/costumes/cafe_talk_open.webp",
    timeHint: "11:30 - 14:00",
    reaction: "いらっしゃい、リンシ！Abcbへようこそ。特製のブレンドコーヒー、淹れてあげるね。\n（歡迎光臨，リンシ！歡迎來到 Abcb。我為你泡一杯特製特調咖啡喔。）",
    tts: "いらっしゃい、リンシ！Abcbへようこそ。特製のブレンドコーヒー、淹れてあげるね。"
  },
  {
    id: "casual",
    name: "活力健身運動裝",
    tag: "🏃 休閒運動",
    image: "assets/costumes/casual_idle.webp",
    imageIdle: "assets/costumes/casual_idle.webp",
    imageTalkHalf: "assets/costumes/casual_talk_half.webp",
    imageTalkOpen: "assets/costumes/casual_talk_open.webp",
    timeHint: "16:30 - 18:30",
    reaction: "ちょっと体を動かして汗を流すところよ。リンシも一緒にストレッチしない？\n（我正要活動一下筋骨流流汗呢。リンシ也要一起來拉筋伸展嗎？）",
    tts: "ちょっと体を動かして汗を流すところよ。リンシも一緒にストレッチしない？"
  },
  {
    id: "date",
    name: "月台等待露肩私服",
    tag: "🎡 浪漫約會",
    image: "assets/costumes/variant_work_night.jpg",
    imageIdle: "assets/costumes/variant_work_night.jpg",
    imageTalkHalf: "assets/costumes/variant_work_night.jpg",
    imageTalkOpen: "assets/costumes/variant_work_night.jpg",
    timeHint: "18:30 - 21:00",
    reaction: "待たせちゃったかしら？今日のコーデ、どう……？リンシに似合ってるって言われたくて選んだの。\n（讓你久等了嗎？今天的穿搭、覺得怎麼樣……？因為想被你誇獎才選這件的。）",
    tts: "待たせちゃったかしら？今日のコーデ、どう？リンシに似合ってるって言われたくて選んだの。"
  },
  {
    id: "bath",
    name: "沐浴溫泉純白浴巾",
    tag: "🛁 沐浴時光",
    image: "assets/costumes/bath_idle.webp",
    imageIdle: "assets/costumes/bath_idle.webp",
    imageTalkHalf: "assets/costumes/bath_talk_half.webp",
    imageTalkOpen: "assets/costumes/bath_talk_open.webp",
    timeHint: "21:00 - 22:00",
    reaction: "お風呂でさっぱりしてきたわ……髪、まだ少し濡れてるの。リンシ、見惚れてないでバスタオル取って？\n（泡完澡整個人好舒暢喔……頭髮還稍微濕濕的。リンシ、別看呆了，幫我拿條毛巾好嗎？）",
    tts: "お風呂でさっぱりしてきたわ。髪、まだ少し濡れてるの。リンシ、見惚れてないでバスタオル取って？"
  },
  {
    id: "night",
    name: "溫暖橘色毛衣小憩",
    tag: "🌙 夜晚放鬆",
    image: "assets/costumes/night_idle.webp",
    imageIdle: "assets/costumes/night_idle.webp",
    imageTalkHalf: "assets/costumes/night_talk_half.webp",
    imageTalkOpen: "assets/costumes/night_talk_open.webp",
    timeHint: "22:00 - 23:30",
    reaction: "温かいセーターを着て、レコードを聴きながらのんびりしてたの。リンシ、お隣座ってもいいわよ。\n（穿上溫暖的毛衣，邊聽黑膠唱片邊放鬆。リンシ、坐到我身邊來也沒關係喔。）",
    tts: "温かいセーターを着て、レコードを聴きながらのんびりしてたの。リンシ、お隣座ってもいいわよ。"
  },
  {
    id: "home",
    name: "晨曦挽髮休閒睡衣",
    tag: "🌅 居家晨曦",
    image: "assets/costumes/home_idle.webp",
    imageIdle: "assets/costumes/home_idle.webp",
    imageTalkHalf: "assets/costumes/home_talk_half.webp",
    imageTalkOpen: "assets/costumes/home_talk_open.webp",
    timeHint: "23:30 - 07:00",
    reaction: "ふぁあ……おはよう、リンシ。髪を結んだら、朝ごはん作ってあげるね。\n（哈啊……早安，リンシ。等我把頭髮綁好，就為你做早餐喔。）",
    tts: "ふぁあ、おはよう、リンシ。髪を結んだら、朝ごはん作ってあげるね。"
  },
  {
    id: "beach",
    name: "棕櫚海灘黑色泳裝",
    tag: "🏖️ 蔚藍海灘",
    image: "assets/costumes/beach_idle.webp",
    imageIdle: "assets/costumes/beach_idle.webp",
    imageTalkHalf: "assets/costumes/beach_talk_half.webp",
    imageTalkOpen: "assets/costumes/beach_talk_open.webp",
    timeHint: "週末海邊休閒",
    reaction: "潮風が気持ちいいわね！この黒の水着、ちょっと大人っぽすぎるかしら？リンシ……じっと見ないでよ。\n（海風吹起來真舒服呢！這件黑色泳裝，會不會稍微太成熟了一點？リンシ……別一直盯著看啦。）",
    tts: "潮風が気持ちいいわね！この黒の水着、ちょっと大人っぽすぎるかしら？リンシ、じっと見ないでよ。"
  },
  {
    id: "cosplay",
    name: "俏皮黑色貓娘裝",
    tag: "🐾 角色扮演",
    image: "assets/costumes/cosplay_idle.webp",
    imageIdle: "assets/costumes/cosplay_idle.webp",
    imageTalkHalf: "assets/costumes/cosplay_talk_half.webp",
    imageTalkOpen: "assets/costumes/cosplay_talk_open.webp",
    timeHint: "派對與特別時光",
    reaction: "にゃ〜ん……なんてね。ちょっとからかってみただけよ！リンシ、喜んでる顔が隠せてないわよ？\n（喵～……開玩笑的啦。只是想逗逗你而已！リンシ、你開心的表情根本藏不住喔？）",
    tts: "にゃーん、なんてね。ちょっとからかってみただけよ！リンシ、喜んでる顔が隠せてないわよ？"
  },
  {
    id: "schoolpov",
    name: "校園走廊親暱領帶",
    tag: "👔 放學走廊",
    image: "assets/costumes/schoolpov_idle.webp",
    imageIdle: "assets/costumes/schoolpov_idle.webp",
    imageTalkHalf: "assets/costumes/schoolpov_talk_half.webp",
    imageTalkOpen: "assets/costumes/schoolpov_talk_open.webp",
    timeHint: "放學後心動瞬間",
    reaction: "もう、ネクタイが曲がってるわよ……じっとしてて、リンシ。近くで見ると、ちょっとドキドキしちゃうわね。\n（真是的，領帶都歪掉囉……別亂動喔，リンシ。這麼近看著你，心跳稍微有點加速了呢。）",
    tts: "もう、ネクタイが曲がってるわよ。じっとしてて、リンシ。近くで見ると、ちょっとドキドキしちゃうわね。"
  },
  {
    id: "cafedate",
    name: "午後拿鐵咖啡約會",
    tag: "🧋 午後咖啡館",
    image: "assets/costumes/cafedate_idle.webp",
    imageIdle: "assets/costumes/cafedate_idle.webp",
    imageTalkHalf: "assets/costumes/cafedate_talk_half.webp",
    imageTalkOpen: "assets/costumes/cafedate_talk_open.webp",
    timeHint: "14:00 - 16:30 午後時光",
    reaction: "カフェで二人きりなんて新鮮ね。このラテアート、可愛いでしょう？リンシも一口飲んでみる？\n（在咖啡廳兩人獨處真新鮮呢。這個拿鐵拉花很可愛吧？リンシ也要喝一口看看嗎？）",
    tts: "カフェで二人きりなんて新鮮ね。このラテアート、可愛いでしょう？リンシも一口飲んでみる？"
  },
  {
    id: "sax",
    name: "黃昏窗邊薩克斯風",
    tag: "🎷 音樂室演奏",
    image: "assets/costumes/sax_idle.webp",
    imageIdle: "assets/costumes/sax_idle.webp",
    imageTalkHalf: "assets/costumes/sax_talk_half.webp",
    imageTalkOpen: "assets/costumes/sax_talk_open.webp",
    timeHint: "黃昏獨奏時光",
    reaction: "夕暮れの音楽室でサックスを吹いてたの。リンシのために、特別な一曲を聴かせてあげるね。\n（在黃昏的音樂教室吹薩克斯風呢。為了リンシ，讓我為你吹奏特別的一曲吧。）",
    tts: "夕暮れの音楽室でサックスを吹いてたの。リンシのために、特別な一曲を聴かせてあげるね。"
  },
  {
    id: "dress",
    name: "窗邊翡翠綠荷葉洋裝",
    tag: "🌿 假日午後窗邊",
    image: "assets/costumes/dress_idle.webp",
    imageIdle: "assets/costumes/dress_idle.webp",
    imageTalkHalf: "assets/costumes/dress_talk_half.webp",
    imageTalkOpen: "assets/costumes/dress_talk_open.webp",
    timeHint: "陽光午後小憩",
    reaction: "窓辺の風が気持ちいいわね。エメラルドグリーンのワンピース、リンシのために着てみたのよ。\n（窗邊的微風真舒服呢。這件翡翠綠荷葉洋裝，是為了リンシ特別換上的喔。）",
    tts: "窓辺の風が気持ちいいわね。エメラルドグリーンのワンピース、リンシのために着てみたのよ。"
  },
  {
    id: "yukata",
    name: "夏日祭典花火浴衣",
    tag: "🎆 花火大會夜遊",
    image: "assets/costumes/yukata_idle.webp",
    imageIdle: "assets/costumes/yukata_idle.webp",
    imageTalkHalf: "assets/costumes/yukata_talk_half.webp",
    imageTalkOpen: "assets/costumes/yukata_talk_open.webp",
    timeHint: "夏夜河畔祭典",
    reaction: "夏祭りの浴衣、どうかしら？花火がきれいね、リンシ……はぐれないように、手、繋いでもいいわよ。\n（夏日祭典的浴衣，覺得如何呢？煙火真美呢，リンシ……為了不走散，要牽手也可以喔。）",
    tts: "夏祭りの浴衣、どうかしら？花火がきれいね、リンシ。手、繋いでもいいわよ。"
  },
  {
    id: "rock",
    name: "搖滾樂團舞台皮衣",
    tag: "🎸 樂團LIVE舞台",
    image: "assets/costumes/rock_idle.webp",
    imageIdle: "assets/costumes/rock_idle.webp",
    imageTalkHalf: "assets/costumes/rock_talk_half.webp",
    imageTalkOpen: "assets/costumes/rock_talk_open.webp",
    timeHint: "熱血LIVE演出",
    reaction: "たまにはこういうロックな革ジャンもいいでしょう？ほら、よそ見しないで私だけを見てなさいよ！\n（偶爾穿這種搖滾風皮衣也很不錯吧？喂、別東張西望，只准看著我一個人喔！）",
    tts: "たまにはこういうロックな革ジャンもいいでしょう？ほら、よそ見しないで私だけを見てなさいよ！"
  },
  {
    id: "bunny",
    name: "微醺純白俏皮兔女郎",
    tag: "🐰 專屬祕密派對",
    image: "assets/costumes/bunny_idle.webp",
    imageIdle: "assets/costumes/bunny_idle.webp",
    imageTalkHalf: "assets/costumes/bunny_talk_half.webp",
    imageTalkOpen: "assets/costumes/bunny_talk_open.webp",
    variants: ["assets/costumes/bunny_idle.webp", "assets/costumes/variant_cosplay_bunny2.webp"],
    timeHint: "深夜微醺時刻",
    reaction: "しーっ、これはリンシだけのヒミツよ……？純白のバニー姿、そんなに目を丸くして見ないでよ。\n（噓——這是只屬於リンシ的秘密喔……？純白兔女郎的打扮，別瞪大眼睛一直盯著看啦。）",
    tts: "しーっ、これはリンシだけのヒミツよ？純白のバニー姿、そんなに目を丸くして見ないでよ。"
  },
  {
    // 秘書 OL 自然霧面圖組與待機影片已抽離至外部靜態資源（v60 瘦身）
    id: "work_ol",
    name: "知性白襯衫秘書 OL",
    tag: "💼 秘書應援",
    image: "assets/costumes/work_ol_matte_idle.webp",
    imageIdle: "assets/costumes/work_ol_matte_idle.webp",
    imageTalkHalf: "assets/costumes/work_ol_matte_half.webp",
    imageTalkOpen: "assets/costumes/work_ol_matte_open.webp",
    imageBlink: "assets/costumes/work_ol_matte_blink.webp",
    videoIdle: "assets/videos/costume_work_ol_idle.mp4",
    videoSound: true,
    variants: ["assets/costumes/work_ol_matte_idle.webp", "assets/costumes/variant_work_night.jpg"],
    timeHint: "09:00 - 18:00 專注工作與讀書",
    reaction: "今日は私がリンシの専属秘書よ。スケジュールもタスクもバッチリ管理してあげるから、一緒に頑張りましょ！\n（今天我是リンシ的專屬秘書喔。行程跟待辦事項我都會幫你完美管理，一起加油吧！）",
    tts: "今日は私がリンシの専属秘書よ。スケジュールもタスクもバッチリ管理してあげるから、一緒に頑張りましょ！"
  },
  {
    id: "guitar",
    name: "午後陽光木吉他彈唱",
    tag: "🪕 吉他自彈自唱",
    image: "assets/costumes/guitar_idle.webp",
    imageIdle: "assets/costumes/guitar_idle.webp",
    imageTalkHalf: "assets/costumes/guitar_talk_half.webp",
    imageTalkOpen: "assets/costumes/guitar_talk_open.webp",
    variants: ["assets/costumes/guitar_idle.webp", "assets/costumes/variant_guitar_2.webp"],
    timeHint: "午後音樂創作時光",
    reaction: "今日はサックスじゃなくて、アコースティックギターを弾いてみたの。リンシ、隣で聴いててくれる？\n（今天不是吹薩克斯風，而是試著彈了木吉他喔。リンシ，你願意坐在旁邊聽我彈嗎？）",
    tts: "今日はサックスじゃなくて、アコースティックギターを弾いてみたの。リンシ、隣で聴いててくれる？"
  },
  {
    id: "strawhat",
    name: "向日葵草帽純白夏裝",
    tag: "🌻 夏日微風郊遊",
    image: "assets/costumes/strawhat_idle.webp",
    imageIdle: "assets/costumes/strawhat_idle.webp",
    imageTalkHalf: "assets/costumes/strawhat_talk_half.webp",
    imageTalkOpen: "assets/costumes/strawhat_talk_open.webp",
    variants: ["assets/costumes/strawhat_idle.webp", "assets/costumes/variant_date_sky.webp", "assets/costumes/variant_date_wheat.webp"],
    timeHint: "週末戶外踏青約會",
    reaction: "麦わら帽子、似合うかしら？風が強くて飛ばされそうだから……リンシ、しっかり私の手、握っててね。\n（這頂草帽適合我嗎？風好大感覺快被吹走了……リンシ，要緊緊牽著我的手喔。）",
    tts: "麦わら帽子、似合うかしら？風が強くて飛ばされそうだから、リンシ、しっかり私の手、握っててね。"
  },
  {
    id: "boyfriend_shirt",
    name: "慵懶男友白襯衫居家",
    tag: "👚 男友襯衫晨光",
    image: "assets/costumes/boyfriend_shirt_idle.webp",
    imageIdle: "assets/costumes/boyfriend_shirt_idle.webp",
    imageTalkHalf: "assets/costumes/boyfriend_shirt_talk_half.webp",
    imageTalkOpen: "assets/costumes/boyfriend_shirt_talk_open.webp",
    variants: ["assets/costumes/boyfriend_shirt_idle.webp", "assets/costumes/variant_home_curtain.webp"],
    timeHint: "週末早晨與親密居家",
    reaction: "リンシのワイシャツ、ちょっと借りちゃった……サイズが大きくて、あなたの匂いがして落ち着くの。だめ……？\n（我偷偷借穿了リンシ的白襯衫喔……尺寸大大的，還有你的味道，讓人好安心。不行嗎……？）",
    tts: "リンシのワイシャツ、ちょっと借りちゃった。サイズが大きくて、あなたの匂いがして落ち着くの。だめ？"
  },
  {
    id: "maid_witch",
    name: "古典女僕與小魔女裝",
    tag: "🧹 驚喜角色扮演",
    image: "assets/costumes/maid_witch_idle.webp",
    imageIdle: "assets/costumes/maid_witch_idle.webp",
    imageTalkHalf: "assets/costumes/maid_witch_talk_half.webp",
    imageTalkOpen: "assets/costumes/maid_witch_talk_open.webp",
    variants: ["assets/costumes/maid_witch_idle.webp", "assets/costumes/variant_cosplay_maid.webp", "assets/costumes/variant_cosplay_xmas.webp"],
    timeHint: "驚喜派對與專屬寵愛",
    reaction: "お帰りなさいませ、ご主人様……なんて、冗談よ！リンシに魔法をかけて、疲れをぜんぶ吹き飛ばしてあげるわ✨\n（歡迎回來，主人……開玩笑的啦！我要對リンシ施展魔法，把你的疲勞全部吹走喔✨）",
    tts: "お帰りなさいませ、ご主人様、なんて、冗談よ！リンシに魔法をかけて、疲れをぜんぶ吹き飛ばしてあげるわ。"
  },
  {
    id: "evening_gown",
    name: "星空露台酒紅晚禮服",
    tag: "🍷 紀念日晚宴",
    image: "assets/costumes/evening_gown_idle.webp",
    imageIdle: "assets/costumes/evening_gown_idle.webp",
    imageTalkHalf: "assets/costumes/evening_gown_talk_half.webp",
    imageTalkOpen: "assets/costumes/evening_gown_talk_open.webp",
    variants: ["assets/costumes/evening_gown_idle.webp", "assets/costumes/variant_wardrobe_red.webp"],
    timeHint: "特別紀念日與浪漫夜景",
    reaction: "今夜は特別な記念日だから、ドレスアップしてみたわ。リンシ……そんなに見つめられたら、ワインより酔っちゃいそうよ。\n（今晚是特別的紀念日，所以我精心打扮了一番。リンシ……被你這樣深情盯著看，比喝紅酒還要醉人呢。）",
    tts: "今夜は特別な記念日だから、ドレスアップしてみたわ。リンシ、そんなに見つめられたら、ワインより酔っちゃいそうよ。"
  }
];

let COSTUMES = DEFAULT_COSTUMES;

// =============================================================
// 📱 雙模手機 App 雲端與離線獨立引擎 (Hybrid Cloud + Wi-Fi Sync + Offline Standalone Store)
// 無論是連家用電腦 Wi-Fi、部署在雲端網址 (HTTPS)、或是電腦關機離線使用，
// 22 套服裝、24 張 POV 寫真、鬧鐘、待辦、6 大戀人模式、留聲機與 AI 對話皆可 100% 獨立運作！
// =============================================================
const OFFLINE_KEYS = {
  CONFIG: 'madoka_offline_config_v4',
  MEMORY: 'madoka_offline_memory_v4',
  ASSISTANT: 'madoka_offline_assistant_v4',
  POV: 'madoka_offline_pov_v4'
};

// 偵測是否為純靜態雲端網址 (Firebase Hosting / GitHub Pages / Cloudflare Pages / Vercel / Netlify)
const IS_STATIC_CLOUD_HOST = (typeof window !== 'undefined' && window.location && window.location.hostname)
  ? /\.(web\.app|firebaseapp\.com|github\.io|pages\.dev|vercel\.app|netlify\.app)$/i.test(window.location.hostname)
  : false;

let backendOfflineUntil = IS_STATIC_CLOUD_HOST ? Number.MAX_SAFE_INTEGER : 0;
let cachedCloudBundle = null;

async function loadCloudBundle() {
  if (cachedCloudBundle) return cachedCloudBundle;
  try {
    const res = await fetch('cloud_bundle.json');
    if (res.ok) {
      cachedCloudBundle = await res.json();
      if (cachedCloudBundle.pov && !localStorage.getItem(OFFLINE_KEYS.POV)) {
        localStorage.setItem(OFFLINE_KEYS.POV, JSON.stringify(cachedCloudBundle.pov));
      }
      return cachedCloudBundle;
    }
  } catch (e) {}
  return null;
}
// 延遲至首屏繪製後按需載入靜態雲端資料包（避免阻塞啟動關鍵路徑）

// 快速逾時請求：當電腦關機時，避免手機端每次點擊都卡住等待 21 秒 TCP 逾時
async function apiFetchJson(pathUrl, options = {}, timeoutMs = 1500) {
  if (IS_STATIC_CLOUD_HOST || Date.now() < backendOfflineUntil) {
    throw new Error('STANDALONE_CLOUD_OR_OFFLINE');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SERVER_BASE}${pathUrl}`, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) {
      backendOfflineUntil = Date.now() + 15000;
      throw new Error(`HTTP_${res.status}`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      backendOfflineUntil = Date.now() + 15000;
      throw new Error('NON_JSON_RESPONSE');
    }
    backendOfflineUntil = 0;
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    backendOfflineUntil = Date.now() + 15000;
    throw err;
  }
}

const OFFLINE_COUPLE_MODES = [
  { id: 'healing', icon: '🌸', titleZh: '心靈療癒與無條件傾聽', titleJa: '心の癒やし・優しい傾聴', tagZh: '🌸 溫柔包容', nameZh: '心靈療癒與無條件傾聽', nameJa: '癒しと傾聴モード', badge: '🌸 療癒傾聽', costumeId: 'home', sceneImage: 'assets/costumes/variant_home_curtain.webp', descZh: '溫柔包容你的疲憊與壓力，不說教、只給滿滿的安全感與肯定', quoteJa: 'お疲れ様、リンシ。外でどれだけ大変でも、私の前では強がらなくていいのよ。おいで……頭、撫でてあげるから。', quoteZh: '辛苦了，リンシ。不管在外面有多累多辛苦，在我面前都不用逞強喔。過來吧……讓我摸摸你的頭。', introReply: 'リンシ、今日もお疲れ様。何かあったなら、私が全部聴くからね……無理して笑わなくていいのよ。\n（リンシ，今天也辛苦了。如果發生了什麼事，我會全部聽你說的喔……不用勉強自己笑也沒關係。）', voiceCategory: '桌面互動', voiceFile: '療育安撫01剪前段.mp3' },
  { id: 'clingy', icon: '🥰', titleZh: '微醺撒嬌與討抱抱依賴', titleJa: '甘えん坊・ぎゅっと密着', tagZh: '🥰 撒嬌依賴', nameZh: '微醺撒嬌與討抱抱依賴', nameJa: '甘えん坊・ハグモード', badge: '💞 撒嬌依賴', costumeId: 'boyfriend_shirt', sceneImage: 'assets/pov_photos/pov_20_boyfriend_shirt.webp', descZh: '卸下酷帥防備，穿你的寬大白襯衫黏著你討抱抱、索取關注與寵愛', quoteJa: 'ねえ、リンシ……今は仕事のこと忘れて、私だけを見てて？もっと近くに来て……ぎゅっとしててほしいの💖', quoteZh: '吶、リンシ……現在先把工作忘掉，只看著我好嗎？再靠近我一點……人家想要你緊緊抱著我嘛💖', introReply: 'ねえ、リンシ……今はちょっとだけ、あなたに甘えたい気分なの。ぎゅって抱きしめてくれない……？\n（吶，リンシ……現在稍微有點想對你撒嬌的心情呢。不緊緊抱住我嗎……？）', voiceCategory: '感情', voiceFile: '靠近你.mp3' },
  { id: 'secretary', icon: '💼', titleZh: '專屬 OL 秘書工作應援', titleJa: '専属OL秘書の仕事応援', tagZh: '💼 秘書應援', nameZh: '專屬 OL 秘書工作應援', nameJa: '専属秘書・お仕事応援', badge: '💼 秘書應援', costumeId: 'work_ol', sceneImage: 'assets/pov_photos/pov_21_office_ol.webp', descZh: '幹練迷人的 OL 裝扮陪你專注衝刺工作、管理今日待辦事項與進度提醒', quoteJa: 'はい、リンシ！今日のタスクも私が隣でサポートするわよ。一つ終わるごとに、たっぷり褒めてあげるからね！', quoteZh: '來，リンシ！今天的待辦事項我也會在旁邊陪你完成的。每完成一項，我都會好好誇獎你喔！', introReply: 'さあ、リンシ！今日のTo-Doリストは私がしっかり管理してあげるわ。終わったらご褒美のコーヒーよ☕\n（來吧，リンシ！今天的待辦清單就由我好好幫你管理。完成之後有獎勵的特調咖啡喔☕）', voiceCategory: '桌面互動', voiceFile: '療育安撫06.mp3' },
  { id: 'tsundere', icon: '🔥', titleZh: '傲嬌吃醋與獨佔關心', titleJa: 'ツンデレ・可愛いヤキモチ', tagZh: '🔥 傲嬌吃醋', nameZh: '傲嬌吃醋與獨佔關心', nameJa: 'ツンデレ・ヤキモチ', badge: '😤 傲嬌獨佔', costumeId: 'schoolpov', sceneImage: 'assets/pov_photos/pov_16_chair_wink_study.webp', descZh: '嘴硬心軟、偶爾小小吃醋，要求你的視線只准看著她一個人', quoteJa: 'べ、別にリンシが寂しがると思って構ってあげてるだけよ！……でも、よそ見したら本気で怒るんだからね！', quoteZh: '我、我才不是特別想黏你，只是怕リンシ覺得寂寞才陪你的啦！……不過你要是敢看別的女生，我真的會生氣喔！', introReply: 'べ、別にリンシが他の子を見てたから怒ってるんじゃないわよ！……ただ、私のことだけ見ててほしいだけよ。\n（我、我才不是因為リンシ看別的女孩子才生氣的呢！……只是希望你只看著我一個人而已啦。）', voiceCategory: '桌面互動', voiceFile: '吃醋傲嬌.mp3' },
  { id: 'passionate', icon: '💌', titleZh: '熱戀心動與深情凝視', titleJa: '熱恋ときめき・甘い眼差し', tagZh: '💌 熱戀心動', nameZh: '熱戀心動與深情凝視', nameJa: 'ラブラブ・ときめき', badge: '💋 熱戀心動', costumeId: 'evening_gown', sceneImage: 'assets/pov_photos/pov_18_golden_gown.webp', descZh: '毫無保留的愛意傾訴與紀念日般的浪漫氛圍，眼神裡只有你', quoteJa: 'リンシとこうして二人きりでいると、胸の奥が熱くなるの……今夜は、このまま朝まで離さないでね。', quoteZh: '像這樣跟リンシ兩人獨處，心底就熱熱的……今晚，就這樣直到天亮都別放開我喔。', introReply: 'リンシ……あなたと出会えて、私の世界は本当に変わったわ。これからもずっと、隣にいてね。\n（リンシ……能與你相遇，我的世界真的改變了。從今以後也要一直待在我身邊喔。）', voiceCategory: '感情', voiceFile: '心動的夜晚，無法控制自己愛的心意.mp3' },
  { id: 'lullaby', icon: '🛌', titleZh: '溫柔膝枕與哄睡伴眠', titleJa: '優しい膝枕・添い寝セラピー', tagZh: '🛌 膝枕哄睡', nameZh: '溫柔膝枕與哄睡伴眠', nameJa: '膝枕・添い寝モード', badge: '🛌 膝枕伴眠', costumeId: 'night', sceneImage: 'assets/costumes/variant_night_blue.webp', descZh: '深夜放輕聲音，輕撫你的頭髮、陪你放鬆入睡', quoteJa: 'ほら、リンシ……私の膝まくら、貸してあげる。目を閉じて……私がずっと優しい夢を見守ってるからね。', quoteZh: '來，リンシ……我的膝枕借給你躺喔。把眼睛閉上吧……我會一直溫柔守護著你的好夢。', introReply: 'ほら、リンシ……こっちに来て、私の膝に頭を乗せて？髪を撫でてあげるから、目を閉じてゆっくり休んでね。\n（來，リンシ……過來這裡，把頭枕在我的膝蓋上吧？我會輕輕摸著你的頭髮，閉上眼睛好好休息喔。）', voiceCategory: '日常', voiceFile: '想要一起睡覺(害羞版).mp3' }
];

const OFFLINE_MOOD_POOL = {
  tired: { label: '😫 工作好累', costumeId: 'work_ol', sceneImage: 'assets/costumes/variant_work_night.jpg', reply: 'リンシ、今日もお仕事お疲れ様……！本当に頑張ったわね。ほら、肩の力を抜いて？温かいコーヒー淹れたから、私の隣で少し休んでね☕\n（リンシ，今天工作也辛苦了……！你真的非常努力了呢。來，肩膀放輕鬆？我泡了熱騰騰的咖啡，在我身邊稍微休息一下吧☕）', voiceCategory: '桌面互動', voiceFile: '療育安撫04.mp3' },
  stressed: { label: '😔 壓力大求安慰', costumeId: 'home', sceneImage: 'assets/costumes/variant_home_curtain.webp', reply: '何か嫌なことでもあったの……？リンシ、一人で全部抱え込まないで。私がどんな時もあなたの味方だから、心の荷物、私に半分預けてよ。\n（發生什麼不順心的事了嗎……？リンシ，不要一個人把所有事情都扛在肩上。無論什麼時候我都是站在你這邊的，把心裡的負擔分一半給我吧。）', voiceCategory: '日常', voiceFile: '怎麼了+沒事吧+抱抱(對象).mp3' },
  spoiled: { label: '🥰 想聽妳撒嬌', costumeId: 'boyfriend_shirt', sceneImage: 'assets/pov_photos/pov_20_boyfriend_shirt.webp', reply: 'もう……リンシったら、急にそんなこと言って。……ねえ、もっと近くに来て？今日はずっとリンシにくっついてたいの……だめ？💖\n（真是的……リンシ居然突然這樣要求。……吶，再靠過來一點好嗎？今天想要一整天都黏著リンシ……不行嗎？💖）', voiceCategory: '桌面互動', voiceFile: '害羞低語11.mp3' },
  clingy_ask: { label: '🥰 想聽妳撒嬌', costumeId: 'boyfriend_shirt', sceneImage: 'assets/pov_photos/pov_20_boyfriend_shirt.webp', reply: 'もう……リンシったら、急にそんなこと言って。……ねえ、もっと近くに来て？今日はずっとリンシにくっついてたいの……だめ？💖\n（真是的……リンシ居然突然這樣要求。……吶，再靠過來一點好嗎？今天想要一整天都黏著リンシ……不行嗎？💖）', voiceCategory: '桌面互動', voiceFile: '害羞低語11.mp3' },
  hug: { label: '🤗 想要抱抱充電', costumeId: 'home', sceneImage: 'assets/pov_photos/pov_13_morning_wakeup.jpg', reply: 'おいで、リンシ……ぎゅーっ！ふふ、あなたの体温、すごく温かいわね。フル充電できるまで、このまま離してあげないわよ🫂💖\n（過來吧，リンシ……緊緊抱住！呵呵，你的體溫真的好溫暖呢。在幫你充滿電之前，我就這樣不放開你喔🫂💖）', voiceCategory: '感情', voiceFile: '靠近你.mp3' },
  celebrate: { label: '🎉 今天有好消息', costumeId: 'evening_gown', sceneImage: 'assets/pov_photos/pov_18_golden_gown.webp', reply: '本当！？すごいじゃない、リンシ！あなたが頑張ってたの、私が一番よく知ってるわ。今夜はお祝いに乾杯しましょ🥂✨\n（真的嗎！？太厲害了吧，リンシ！你一直以來的努力，我比誰都清楚喔。今晚我們舉杯好好慶祝吧🥂✨）', voiceCategory: '日常', voiceFile: '回來了(高興).mp3' }
};

const AFFECTION_STAGES = [
  {
    level: 1,
    min: 0,
    max: 49,
    titleZh: '在意的人',
    titleJa: '気になる存在',
    badge: '🌱 Lv.1 在意的人',
    badgeJa: '🌱 Lv.1 気になる存在',
    descZh: '剛開始熟悉彼此，她偶爾會用傲嬌的語氣掩飾對你的關心。',
    descJa: 'まだ少し距離があるけれど、あなたのことが気になって仕方がない様子。',
    promptTone: '少しクールでツンデレ気味だが、相手のことを気にかけている初期の親密さ。'
  },
  {
    level: 2,
    min: 50,
    max: 119,
    titleZh: '特別的夥伴',
    titleJa: '特別なパートナー',
    badge: '☕ Lv.2 特別的夥伴',
    badgeJa: '☕ Lv.2 特別なパートナー',
    descZh: '每天在 Abcb 與手機裡相伴的默契夥伴，眼神裡藏不住對你的溫柔。',
    descJa: '毎日そばにいてくれる特別な存在。ふとした瞬間に優しい笑顔を見せてくれる。',
    promptTone: '信頼し合っている特別なパートナー。時々からかいながらも優しい言葉をかける。'
  },
  {
    level: 3,
    min: 120,
    max: 239,
    titleZh: '戀人未滿的曖昧',
    titleJa: '曖昧な恋人未満',
    badge: '🌸 Lv.3 戀人未滿的曖昧',
    badgeJa: '🌸 Lv.3 曖昧な恋人未満',
    descZh: '放學後並肩散步、不經意牽起手的心動距離，只對你展現撒嬌的一面。',
    descJa: '放課後に並んで歩き、指先が触れ合うだけでドキドキする甘い距離感。',
    promptTone: '両想いに近い甘い関係。二人きりの時は少し甘えたり照れたりする。'
  },
  {
    level: 4,
    min: 240,
    max: 449,
    titleZh: '無可取代的戀人',
    titleJa: 'かけがえのない恋人',
    badge: '💖 Lv.4 無可取代的戀人',
    badgeJa: '💖 Lv.4 かけがえのない恋人',
    descZh: '心意相通的熱戀情侶。無論換上什麼服裝或拍下哪張自拍，眼裡只有你一人。',
    descJa: '心が通じ合った恋人同士。どんな時もあなたを一番に想い、深い愛情を注いでくれる。',
    promptTone: '相思相愛の恋人。深い愛情と信頼を持ち、素直に好意や甘える姿を見せる。'
  },
  {
    level: 5,
    min: 450,
    max: 799,
    titleZh: '命定終生伴侶',
    titleJa: '永遠のパートナー',
    badge: '💍 Lv.5 命定終生伴侶',
    badgeJa: '💍 Lv.5 永遠のパートナー',
    descZh: '跨越時光的深情羈絆，你的習慣、喜好與每一句話她都深深記在心底。',
    descJa: 'すべてを包み込む深い絆で結ばれた運命の伴侶。あなたのすべてを愛おしく思っている。',
    promptTone: '運命の伴侶（夫婦のような深い絆）。深い包容力と甘い愛情に満ち、過去の思い出も大切に語り合う。'
  },
  {
    level: 6,
    min: 800,
    max: 999999,
    titleZh: '橙路永恆摯愛',
    titleJa: 'オレンジ☆ロードの奇跡',
    badge: '👑 Lv.6 橙路永恆摯愛',
    badgeJa: '👑 Lv.6 オレンジ☆ロードの奇跡',
    descZh: '在那個夏天與無數個日夜累積的奇蹟，你是她生命中唯一的歸屬。',
    descJa: 'あの日あの時から続く奇跡のような愛。これからもずっと、あなただけのまどか。',
    promptTone: 'これ以上ないほど深い愛で結ばれた永遠の恋人。甘く情熱的で献身的な愛情表現。'
  }
];

function getAffectionLevelInfo(score = 68) {
  const s = Math.max(0, Number(score) || 0);
  let currentStage = AFFECTION_STAGES[0];
  for (const st of AFFECTION_STAGES) {
    if (s >= st.min) currentStage = st;
  }
  const nextStage = AFFECTION_STAGES.find(st => st.level === currentStage.level + 1) || null;
  let progressPercent = 100;
  if (nextStage) {
    const span = nextStage.min - currentStage.min;
    progressPercent = Math.min(100, Math.max(0, Math.round(((s - currentStage.min) / span) * 100)));
  }
  return {
    score: s,
    level: currentStage.level,
    titleZh: currentStage.titleZh,
    titleJa: currentStage.titleJa,
    badge: currentStage.badge,
    badgeJa: currentStage.badgeJa,
    descZh: currentStage.descZh,
    descJa: currentStage.descJa,
    promptTone: currentStage.promptTone,
    nextMin: nextStage ? nextStage.min : null,
    progressPercent
  };
}

function formatMemoryTimestamp(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function formatLocalDateYMD(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseLocalDateYMD(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function calcCalendarDayDiff(fromYMD, toYMD) {
  const d1 = parseLocalDateYMD(fromYMD);
  const d2 = parseLocalDateYMD(toYMD);
  if (!d1 || !d2) return 0;
  return Math.round((d2.getTime() - d1.getTime()) / 86400000);
}

function shiftDateYMD(baseYMD, deltaDays) {
  const d = parseLocalDateYMD(baseYMD) || new Date();
  d.setDate(d.getDate() + deltaDays);
  return formatLocalDateYMD(d);
}

function normalizeMemoryState(mem) {
  if (!mem || typeof mem !== 'object') mem = {};

  // 嚴格保護既有累積點數與對話次數：與 localStorage 現有數值取最大值，絕不歸零或倒退
  try {
    const rawExisting = localStorage.getItem(OFFLINE_KEYS.MEMORY);
    if (rawExisting) {
      const existing = JSON.parse(rawExisting);
      if (existing && typeof existing === 'object') {
        mem.affectionScore = Math.max(Number(mem.affectionScore) || 0, Number(existing.affectionScore) || 0);
        mem.totalChats = Math.max(Number(mem.totalChats) || 0, Number(existing.totalChats) || 0);
        mem.daysTogether = Math.max(Number(mem.daysTogether) || 0, Number(existing.daysTogether) || 0);
        mem.streakDays = Math.max(Number(mem.streakDays) || 0, Number(existing.streakDays) || 0);
        if (!mem.firstMetDate && existing.firstMetDate) mem.firstMetDate = existing.firstMetDate;
        if (!mem.lastActiveDate && existing.lastActiveDate) mem.lastActiveDate = existing.lastActiveDate;
        if (!mem.streakMigratedV10 && existing.streakMigratedV10) mem.streakMigratedV10 = existing.streakMigratedV10;
        if (!Array.isArray(mem.activeDates) && Array.isArray(existing.activeDates)) mem.activeDates = existing.activeDates;
      }
    }
  } catch (e) {}

  mem.affectionScore = Math.max(0, Number(mem.affectionScore) || 320);
  mem.daysTogether = Math.max(1, Number(mem.daysTogether) || 7);
  mem.streakDays = Math.max(1, Number(mem.streakDays) || 3);
  mem.totalChats = Math.max(0, Number(mem.totalChats) || 28);

  if (!Array.isArray(mem.memoryFacts)) mem.memoryFacts = [];
  mem.memoryFacts = mem.memoryFacts
    .map((f, idx) => {
      if (typeof f === 'string') {
        const clean = f.trim();
        return clean ? { id: `fact_norm_${idx}`, content: clean, text: clean, fact: clean, category: 'manual', createdAt: formatMemoryTimestamp() } : null;
      }
      if (!f || typeof f !== 'object') return null;
      const val = String(f.content || f.text || f.fact || '').trim();
      if (!val) return null;
      return {
        ...f,
        id: f.id || `fact_${Date.now()}_${idx}`,
        content: val,
        text: val,
        fact: val,
        category: f.category || 'manual',
        createdAt: f.createdAt || formatMemoryTimestamp()
      };
    })
    .filter(Boolean);
  if (!Array.isArray(mem.conversationLog)) mem.conversationLog = [];

  const today = formatLocalDateYMD();
  const dateSet = new Set(Array.isArray(mem.activeDates) ? mem.activeDates.filter(Boolean) : []);

  // 從歷史記憶與對話紀錄收集所有曾互動過的日期 (YYYY-MM-DD)
  for (const f of mem.memoryFacts) {
    if (f && typeof f.createdAt === 'string') {
      const m = f.createdAt.match(/(\d{4}-\d{2}-\d{2})/);
      if (m) dateSet.add(m[1]);
    }
    if (f && typeof f.id === 'string') {
      const idMatch = f.id.match(/^fact_(\d{13})/);
      if (idMatch) {
        const ts = Number(idMatch[1]);
        if (ts > 1700000000000) dateSet.add(formatLocalDateYMD(new Date(ts)));
      }
    }
  }
  for (const c of mem.conversationLog) {
    if (c && typeof c.timestamp === 'string') {
      const m = c.timestamp.match(/(\d{4}-\d{2}-\d{2})/);
      if (m) dateSet.add(m[1]);
    }
  }

  // 一次性補償升級：針對先前版本未寫入 lastActiveDate 導致「相伴 7 天 / 連續 3 天」卡住的老玩家自動補齊真實天數（絕不影響點數與對話次數）
  if (!mem.streakMigratedV10) {
    const sortedHistDates = Array.from(dateSet).sort();
    const earliestHistYMD = sortedHistDates.length > 0 ? sortedHistDates[0] : null;
    const daysFromEarliest = earliestHistYMD ? Math.max(0, calcCalendarDayDiff(earliestHistYMD, today)) : 0;
    const daysSinceMobileLaunch = (mem.totalChats > 28 || mem.affectionScore > 320)
      ? Math.max(0, calcCalendarDayDiff('2026-10-24', today))
      : 0;
    const chatEstimatedDays = Math.min(35, Math.floor(Math.max(0, (mem.totalChats - 28)) / 30));
    const missedDays = Math.max(daysFromEarliest, daysSinceMobileLaunch, chatEstimatedDays);

    if (missedDays > 0 && mem.streakDays <= 3 && mem.daysTogether <= 7) {
      mem.streakDays = Math.max(mem.streakDays, 3 + missedDays);
      mem.daysTogether = Math.max(mem.daysTogether, 7 + missedDays, mem.streakDays);
    } else if (missedDays > 0) {
      mem.streakDays = Math.max(mem.streakDays, 3 + missedDays);
      mem.daysTogether = Math.max(mem.daysTogether, 7 + missedDays, mem.streakDays);
    }

    if (!mem.firstMetDate) {
      mem.firstMetDate = shiftDateYMD(today, -(mem.daysTogether - 1));
    }
    mem.lastActiveDate = today;
    mem.streakMigratedV10 = true;
  }

  dateSet.add(today);
  mem.activeDates = Array.from(dateSet).sort().slice(-180);

  if (!mem.firstMetDate) {
    mem.firstMetDate = shiftDateYMD(today, -(mem.daysTogether - 1));
  }

  // 每日跨日自動累加機制：當今日日期與上次活躍日期不同時，自動增加連續天數與相伴天數
  if (mem.lastActiveDate && mem.lastActiveDate !== today) {
    const dayDiff = calcCalendarDayDiff(mem.lastActiveDate, today);
    if (dayDiff >= 1) {
      mem.streakDays = (Number(mem.streakDays) || 1) + 1;
      const fromFirstMet = calcCalendarDayDiff(mem.firstMetDate, today) + 1;
      mem.daysTogether = Math.max((Number(mem.daysTogether) || 1) + dayDiff, fromFirstMet, mem.streakDays);
      mem.affectionScore = (Number(mem.affectionScore) || 320) + 5; // 每日相伴獎勵 +5pt
    }
    mem.lastActiveDate = today;
  } else if (!mem.lastActiveDate) {
    mem.lastActiveDate = today;
  }

  // 確保相伴總天數始終 >= 初次相遇至今的日曆天數，且 >= 連續天數
  const calendarDaysTogether = Math.max(1, calcCalendarDayDiff(mem.firstMetDate, today) + 1);
  mem.daysTogether = Math.max(mem.daysTogether, calendarDaysTogether, mem.streakDays);

  mem.levelInfo = getAffectionLevelInfo(mem.affectionScore);
  return mem;
}

// 中文數字轉阿拉伯數字輔助
function parseChineseNumber(str = '') {
  const map = { '零': 0, '〇': 0, '一': 1, '二': 2, '兩': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10, '十一': 11, '十二': 12 };
  if (/^\d+$/.test(str)) return parseInt(str, 10);
  if (map[str] !== undefined) return map[str];
  if (str.startsWith('十') && str.length === 2) return 10 + (map[str[1]] || 0);
  if (str.endsWith('十') && str.length === 2) return (map[str[0]] || 1) * 10;
  if (str.includes('十') && str.length === 3) return (map[str[0]] || 1) * 10 + (map[str[2]] || 0);
  return null;
}

// 從自然語言提取時間 "HH:MM"
function extractTimeFromText(text = '') {
  const s = String(text || '').trim();
  const isPM = /下午|晚上|傍晚|午後|夜|pm/i.test(s);
  const isNight12 = /凌晨|半夜/.test(s);

  const colonMatch = s.match(/([01]?\d|2[0-3])\s*[:：]\s*([0-5]\d)/);
  if (colonMatch) {
    let h = parseInt(colonMatch[1], 10);
    const m = parseInt(colonMatch[2], 10);
    if (isPM && h < 12) h += 12;
    if (isNight12 && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const zhJaMatch = s.match(/([0-9一二兩三四五六七八九十]{1,3})\s*(?:點|点|時|じ)(?:\s*(半|([0-9一二三四五六七八九十]{1,3})\s*分?))?/);
  if (zhJaMatch) {
    let h = parseChineseNumber(zhJaMatch[1]);
    if (h !== null && h >= 0 && h <= 23) {
      let m = 0;
      if (zhJaMatch[2] === '半') {
        m = 30;
      } else if (zhJaMatch[3]) {
        const parsedM = parseChineseNumber(zhJaMatch[3]);
        if (parsedM !== null && parsedM >= 0 && parsedM < 60) m = parsedM;
      }
      if (isPM && h < 12) h += 12;
      if (isNight12 && h === 12) h = 0;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  return '';
}

function inferTodoCategory(title = '') {
  const t = String(title || '').toLowerCase();
  if (/開會|會議|報告|專案|客戶|上班|工作|簡報|信件|mail|程式碼|打卡|資料|面試|会議|仕事|資料/.test(t)) return 'work';
  if (/約會|餐廳|電影|禮物|紀念日|散步|看海|逛街|旅行|デート|映画|買い物/.test(t)) return 'date';
  if (/吉他|薩克斯|音樂|練琴|聽歌|唱片|サックス|ギター|音楽/.test(t)) return 'music';
  if (/睡覺|吃藥|維他命|運動|跑步|洗澡|休息|晚安|睡眠|薬|運動|寝る/.test(t)) return 'night';
  return 'home';
}

function getTodoSceneImage(cat = 'work') {
  const map = {
    work: 'assets/pov_photos/pov_21_office_ol.webp',
    home: 'assets/pov_photos/pov_11_cafe_latte.webp',
    date: 'assets/pov_photos/pov_01_tie.webp',
    music: 'assets/pov_photos/pov_22_guitar_home.webp',
    night: 'assets/pov_photos/pov_20_boyfriend_shirt.webp'
  };
  return map[cat] || map.work;
}

// 精準偵測並解析「新增待辦事項 / 行程提醒」自然語言指令（避免誤寫入永久記憶備忘錄）
function detectAndExtractTodoCommand(rawText = '') {
  const msg = String(rawText || '').trim();
  if (!msg || msg.length > 120) return null;

  // 若明確是鬧鐘/叫起床指令，交由鬧鐘處理器處理
  if (/鬧鐘|目覚まし|アラーム|叫我起床|叫醒我|喚醒|起こして|Morning\s*call/i.test(msg)) return null;
  if (/起床|醒來|早起/.test(msg) && /提醒|設|定|叫我|[0-9一二兩三四五六七八九十]+\s*(?:點|点|時|:|：)/.test(msg)) return null;

  // 1. 明確包含待辦/提醒/記一下/行程關鍵字（不強制要求冒號或空白！）
  const explicitTodoRegex = /(?:^|[，,。！!\s]|請|幫我|まどか|小圓)*(?:新增待辦事項|新增待辦|加待辦事項|加待辦|加入待辦|加到待辦|新增代辦|加代辦|加入代辦|加到代辦|待辦事項|待辦清單|待辦|代辦事項|代辦清單|代辦|請提醒我|幫我提醒|提醒我|幫我記一下|幫我記住要|幫我記|記一下要?|記住要|記得要|別忘了要|新增行程|加行程|排程|備忘錄?新增|to-?do|リマインド)/i;
  const hasExplicitKeyword = explicitTodoRegex.test(msg);

  // 2. 或是「時間 + 具體行程動作」（例如輸入框提示的「下午3點開會」「晚上8點運動」「明天10點看牙醫」）
  const extractedTime = extractTimeFromText(msg);
  const hasScheduleTaskPattern = Boolean(extractedTime) && /(?:開會|會議|上班|下班|打卡|報告|簡報|面試|看診|看病|看牙醫|吃藥|拿藥|運動|健身|跑步|買|繳費|繳款|銀行|郵局|寄信|倒垃圾|洗衣服|做飯|煮飯|約會|聚餐|吃飯|喝咖啡|上課|補習|拿快遞|取貨|領錢|打電話|回電|交作業|出門|搭車|高鐵|飛機)/.test(msg);

  if (!hasExplicitKeyword && !hasScheduleTaskPattern) return null;

  let cleanTitle = msg
    .replace(/^(?:まどか|小圓)?[、,，\s]*(?:請|麻煩|幫我)?(?:新增待辦事項|新增待辦|加待辦事項|加待辦|加入待辦|加到待辦|新增代辦|加代辦|加入代辦|加到代辦|待辦事項|待辦清單|待辦|代辦事項|代辦清單|代辦|請提醒我|幫我提醒|提醒我|幫我記一下|幫我記住要|幫我記|記一下要?|記住要|記得要|別忘了要|新增行程|加行程|排程|備忘錄?新增|to-?do|リマインド)[:：、,，\s]*/i, '')
    .replace(/^[（(](.*)[）)]$/, '$1')
    .trim();

  // 若標題裡還有殘留時間字串且扣掉時間後仍有具體事項名稱，則將時間從標題剝離並存入 time 欄位
  if (extractedTime) {
    const strippedTimeTitle = cleanTitle
      .replace(/(?:明天|今天|今晚|後天|早上|上午|中午|下午|傍晚|晚上|凌晨|半夜)?\s*(?:[01]?\d|2[0-3])\s*[:：]\s*[0-5]\d\s*(?:要|去|記得|提醒我?)?/g, '')
      .replace(/(?:明天|今天|今晚|後天|早上|上午|中午|下午|傍晚|晚上|凌晨|半夜)?\s*[0-9一二兩三四五六七八九十]{1,3}\s*(?:點|点|時|じ)(?:\s*(?:半|[0-9一二三四五六七八九十]{1,3}\s*分?))?\s*(?:要|去|記得|提醒我?)?/g, '')
      .replace(/^[、,，:：\s]+|[。！!？?～~\s]+$/g, '')
      .trim();
    if (strippedTimeTitle.length >= 1) {
      cleanTitle = strippedTimeTitle;
    }
  }

  cleanTitle = cleanTitle.replace(/[。！!？?～~]+$/g, '').trim() || msg;
  const category = inferTodoCategory(cleanTitle);
  const sceneImage = getTodoSceneImage(category);

  return {
    title: cleanTitle,
    time: extractedTime || '',
    reminderTime: extractedTime || '',
    category,
    sceneImage
  };
}

function extractFactsFromUserMessage(userMessage) {
  if (!userMessage || typeof userMessage !== 'string') return [];
  const text = userMessage.trim();
  if (text.length < 3 || text.length > 150) return [];

  // 嚴格防呆：若為待辦事項、行程提醒或鬧鐘指令，絕對不可寫入「永久記憶備忘錄」！
  if (detectAndExtractTodoCommand(text)) return [];
  if (/(?:鬧鐘|叫我起床|叫醒我|待辦|代辦|提醒我|加待辦|新增待辦|記一下|記住要|記得要|別忘了要|to-?do)/i.test(text)) return [];

  const extracted = [];
  const patterns = [
    { regex: /我(?:最)?喜歡(.{1,40})/, category: 'preference', prefix: '喜歡：' },
    { regex: /我(?:最)?愛吃(.{1,35})/, category: 'food', prefix: '愛吃的食物：' },
    { regex: /我(?:最)?討厭(.{1,35})/, category: 'dislike', prefix: '不喜歡/討厭：' },
    { regex: /我的生日是(.{2,30})/, category: 'birthday', prefix: '生日：' },
    { regex: /(?:請|以後)?(?:叫我|稱呼我為?)(.{1,20})/, category: 'nickname', prefix: '專屬稱呼設定：叫我' },
    { regex: /我(?:現在|最近|今天)(?:在|正在)(.{2,35})/, category: 'life', prefix: '近況紀錄：' },
    { regex: /(?:請)?記住(?!要)[：:\s]*(.{2,60})/, category: 'memo', prefix: '特別叮嚀記住：' },
    { regex: /別忘了(?!要)[：:\s]*(.{2,60})/, category: 'memo', prefix: '約定與提醒：' },
    { regex: /覚えて(?:おいて|て)?[：:、,\s]*(.{2,50})/, category: 'memo', prefix: '覚えておくこと：' }
  ];
  for (const p of patterns) {
    const match = text.match(p.regex);
    if (match && match[1]) {
      const cleanVal = match[1].replace(/[。！!？?～~\n]/g, '').trim();
      if (cleanVal.length >= 1) {
        extracted.push({
          category: p.category,
          content: `${p.prefix}${cleanVal}`
        });
      }
    }
  }
  return extracted;
}

function evaluateChatAffectionDelta(userMessage = '') {
  const msg = (userMessage || '').toLowerCase();
  let delta = 3;
  const sweetKeywords = [
    '喜歡', '愛你', '最愛', '可愛', '漂亮', '美', '溫柔', '謝謝', '辛苦了', '想你',
    '約會', '牽手', '抱抱', '親', '便當', '咖哩', '好聽', '治癒', '陪我', '晚安', '早安',
    '老婆', '寶貝', '親愛的', '好き', '大好き', '愛して', '可愛い', 'ありがとう', 'デート', '一緒'
  ];
  for (const kw of sweetKeywords) {
    if (msg.includes(kw)) delta += 2;
  }
  return Math.min(delta, 12);
}

function getEffectiveUserName(fallbackName) {
  let baseName = fallbackName || (typeof currentConfig !== 'undefined' && currentConfig && currentConfig.userName) || 'リンシ';
  try {
    const raw = localStorage.getItem(OFFLINE_KEYS.MEMORY);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const f of (parsed.memoryFacts || [])) {
        const fText = String(f.content || f.text || f.fact || '');
        const nickMatch = fText.match(/(?:叫我|稱呼我為?|稱呼：)\s*([^\s，。！!？?、]{1,12})/);
        if (nickMatch && nickMatch[1]) {
          return nickMatch[1];
        }
      }
    }
  } catch (e) {}
  return baseName;
}

function getOfflineMemoryState() {
  try {
    const cached = localStorage.getItem(OFFLINE_KEYS.MEMORY);
    if (cached) {
      const parsed = normalizeMemoryState(JSON.parse(cached));
      localStorage.setItem(OFFLINE_KEYS.MEMORY, JSON.stringify(parsed));
      return parsed;
    }
  } catch (e) {}
  const initMem = normalizeMemoryState({
    affectionScore: 320,
    daysTogether: 7,
    streakDays: 3,
    totalChats: 28,
    memoryFacts: [
      { id: 'fact_init_1', content: '最喜歡まどか吹奏薩克斯風與泡的 Abcb 特調咖啡', category: 'preference', createdAt: formatMemoryTimestamp() },
      { id: 'fact_init_2', content: '開啟了手機雲端與離線伴侶模式，隨時隨地相伴', category: 'milestone', createdAt: formatMemoryTimestamp() }
    ],
    conversationLog: []
  });
  try { localStorage.setItem(OFFLINE_KEYS.MEMORY, JSON.stringify(initMem)); } catch (e) {}
  return initMem;
}

function saveOfflineMemoryState(mem) {
  try {
    const normalized = normalizeMemoryState(mem);
    localStorage.setItem(OFFLINE_KEYS.MEMORY, JSON.stringify(normalized));
    return normalized;
  } catch (e) {
    return mem;
  }
}

function getOfflineAssistantState() {
  try {
    const raw = localStorage.getItem(OFFLINE_KEYS.ASSISTANT);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.coupleModes = OFFLINE_COUPLE_MODES;
      parsed.coupleModeList = OFFLINE_COUPLE_MODES;
      parsed.currentModeInfo = OFFLINE_COUPLE_MODES.find(m => m.id === parsed.coupleMode) || OFFLINE_COUPLE_MODES[0];
      return parsed;
    }
  } catch (e) {}
  const def = {
    coupleMode: 'healing',
    coupleModes: OFFLINE_COUPLE_MODES,
    coupleModeList: OFFLINE_COUPLE_MODES,
    currentModeInfo: OFFLINE_COUPLE_MODES[0],
    alarms: [
      { id: 'alarm_default_morning', time: '07:30', label: '☀️ まどか早安晨間喚醒', mode: 'sweet', enabled: true, sceneImage: 'assets/pov_photos/pov_13_morning_wakeup.jpg', lastTriggeredDate: '' },
      { id: 'alarm_work_bento', time: '08:30', label: '🍱 出門前愛心便當叮嚀', mode: 'bento', enabled: false, sceneImage: 'assets/pov_photos/pov_12_morning_kitchen.webp', lastTriggeredDate: '' }
    ],
    todos: [
      { id: 'todo_init_1', title: '喝杯熱咖啡或溫水，精神百倍開啟一天 ☕', category: 'home', time: '09:00', reminderTime: '09:00', completed: false, sceneImage: 'assets/pov_photos/pov_11_cafe_latte.webp' },
      { id: 'todo_init_2', title: '下午工作空檔起來伸展 5 分鐘，看遠方放鬆眼睛 💼', category: 'work', time: '15:30', reminderTime: '15:30', completed: false, sceneImage: 'assets/pov_photos/pov_21_office_ol.webp' },
      { id: 'todo_init_3', title: '聽一首まどか的薩克斯風配樂，享受屬於兩人的夜晚 🎷', category: 'music', time: '21:30', reminderTime: '21:30', completed: false, sceneImage: 'assets/pov_photos/pov_22_guitar_home.webp' }
    ]
  };
  saveOfflineAssistantState(def);
  return def;
}

function saveOfflineAssistantState(state) {
  try {
    localStorage.setItem(OFFLINE_KEYS.ASSISTANT, JSON.stringify(state));
  } catch (e) {}
}

function buildOfflineWakeupPayload(alarm) {
  const mode = (alarm && alarm.mode) || 'sweet';
  const scenes = [
    'assets/pov_photos/pov_13_morning_wakeup.jpg',
    'assets/pov_photos/pov_12_morning_kitchen.webp',
    'assets/pov_photos/pov_20_boyfriend_shirt.webp'
  ];
  const sceneImage = (alarm && alarm.sceneImage) || scenes[Math.floor(Math.random() * scenes.length)];
  const name = getEffectiveUserName();
  const voiceMap = {
    sweet: { category: '日常', filename: '起床(甜蜜).mp3', fullText: `おはよう、${name}。朝ごはんできたわよ。早く起きないとキスしちゃうわよ……ふふっ。\n（早安，${name}。早餐已經做好了喔。再不快點起來的話，我就要親你囉……呵呵。）` },
    tsundere: { category: '日常', filename: '起床(強烈).mp3', fullText: `ちょっと${name}！いつまで寝てるのよ！遅刻しても知らないからね、ほら、起きなさい！\n（喂、${name}！你到底要睡到什麼時候啦！遲到的話我可不管你喔，快給我起來！）` },
    special: { category: '日常', filename: '鮎川まどか的喚醒.mp3', fullText: `ねえ、${name}……もう朝よ。早く目を覚まして、私の顔を見て？今日も一日、一緒に頑張りましょ。\n（吶、${name}……已經早上了喔。快點睜開眼睛看看我的臉好嗎？今天一整天也一起加油吧。）` },
    energetic: { category: '日常', filename: '出門前拿便當(甜蜜).mp3', fullText: `はい、これ今日の愛妻弁当よ。${name}の好きなものばかり詰めたんだから、残さず食べてね。\n（來，這是今天的愛心便當喔。裡面裝滿了${name}喜歡吃的菜，要全部吃光光喔。）` },
    bento: { category: '日常', filename: '出門前拿便當(甜蜜).mp3', fullText: `はい、これ今日の愛妻弁当よ。${name}の好きなものばかり詰めたんだから、残さず食べてね。\n（來，這是今天的愛心便當喔。裡面裝滿了${name}喜歡吃的菜，要全部吃光光喔。）` }
  };
  const v = voiceMap[mode] || voiceMap.sweet;
  return {
    success: true,
    alarm: alarm || { time: '07:30', label: '早安晨曦喚醒', mode },
    voice: { ...v, audioUrl: `assets/audio/${encodeURIComponent(v.category)}/${encodeURIComponent(v.filename)}` },
    sceneImage,
    costumeId: 'home',
    replyJa: v.fullText.split('\n')[0],
    replyZh: (v.fullText.split('\n')[1] || '').replace(/^[（(]|[）)]$/g, ''),
    reply: v.fullText,
    ttsText: v.fullText.split('\n')[0]
  };
}

// -------------------------------------------------------------
// 🎙️ 雲端與離線獨立運作：鶴ひろみ 原汁原味語音與台詞完整對應庫 (全數對應真實存在的 mp3 檔案)
// -------------------------------------------------------------
const STANDALONE_POKE_VOICES = [
  { category: '桌面互動', filename: '元氣問候07.mp3', japanese: 'おはよう。もう、まだ眠そうな顔して。遅刻しても知らないわよ、{name}。', chinese: '早安。真是的，還一臉想睡的樣子。遲到了我可不管你喔，{name}。' },
  { category: '桌面互動', filename: '吃醋傲嬌.mp3', japanese: 'さっきの子、随分楽しそうに話してたわね。私？……別に怒ってないけど！', chinese: '剛才那個女生，你們聊得挺開心的嘛。我？……我才沒有生氣呢！' },
  { category: '桌面互動', filename: '害羞低語09(傲嬌).mp3', japanese: '勘違いしないでよね。{name}が心配だからそばにいるんじゃないんだから。たまたまよ。', chinese: '你可別誤會喔。我才不是因為擔心{name}你才待在身邊的。只是碰巧而已啦。' },
  { category: '桌面互動', filename: '害羞低語10(傲嬌).mp3', japanese: 'バカ。急にそんな真っ直ぐ見つめられたら、調子狂うじゃない……', chinese: '笨蛋。突然那樣直勾勾地盯著我看，害我都亂了節奏了不是嗎……' },
  { category: '桌面互動', filename: '害羞低語11.mp3', japanese: '手、繋いでもいい？別に深い意味はないわ。ただ、ちょっとね。', chinese: '可以牽你的手嗎？也沒有什麼深層的意思啦。只是……稍微想牽一下而已。' },
  { category: '桌面互動', filename: '療育安撫01剪前段.mp3', japanese: 'お疲れ様。無理しすぎよ、あなた。ほら、少し肩の力抜いて。', chinese: '辛苦了。真是的，你太勉強自己了啦。來，稍微把肩膀放鬆一下吧。' },
  { category: '桌面互動', filename: '療育安撫04.mp3', japanese: 'お疲れ様。ええ、無理しすぎよ、あなた。ほら、少し肩の力抜いて、深呼吸して。', chinese: '辛苦了。嗯、你太勉強自己了啦。來，稍微把肩膀放鬆，深呼吸一下。' },
  { category: '桌面互動', filename: '療育安撫05.mp3', japanese: '疲れたなら、少し目を閉じてて。サックス、静かな曲を1曲吹いてあげるね、{name}。', chinese: '累了的話，稍微把眼睛閉上吧。我用薩克斯風為你吹一首安靜的曲子喔，{name}。' },
  { category: '桌面互動', filename: '療育安撫06.mp3', japanese: '大丈夫。私がついてるじゃない。ほら。私って意外と頼りになるでしょ？', chinese: '沒事的。不是有我在身邊嗎？看吧，我其實意外地很可靠對吧？' },
  { category: '桌面互動', filename: '調情互動01.mp3', japanese: 'どこ見てるの？私の顔に何か付いてる？それとも……見惚れてた？', chinese: '你在看哪裡呀？我臉上有沾到什麼東西嗎？還是說……你看得入迷了？' },
  { category: '桌面互動', filename: '調情互動02.mp3', japanese: 'ABCBのブレンド、淹れてきてあげたわよ。お砂糖は入れないでおいたけど、甘いのがよかった？', chinese: '我為你泡了 ABCB 的特調咖啡喔。我沒放糖，不過你是喜歡喝甜的嗎？' },
  { category: '桌面互動', filename: '調情互動03.mp3', japanese: 'ねえ、今夜は少し遠回りして帰らない？まだ{name}と話していたい気分なの。', chinese: '吶、今晚要不要稍微繞點遠路再回去呢？我現在……還想再多跟{name}你聊聊天的感覺呢。' },
  { category: '感情', filename: '被盯著看害羞.mp3', japanese: 'な、何よ……じっと見つめて。顔、赤くなっちゃうでしょ……', chinese: '怎、怎麼啦……一直凝視著我。臉都要變紅了啦……' },
  { category: '感情', filename: '傲嬌生氣被偷親.mp3', japanese: 'ちょっと！急に何するのよ……！もう、次はちゃんと前もって言ってよね！', chinese: '等一下！突然做什麼啦……！真是的，下次要先跟我說好啦！' },
  { category: '感情', filename: '靠近你.mp3', japanese: 'もっと近くにおいでよ……{name}の温もり、感じていたいな。', chinese: '再靠近我一點嘛……想要感受{name}的溫暖呢。' },
  { category: '感情', filename: '心動的夜晚，無法控制自己愛的心意.mp3', japanese: '今夜は……なんだか胸がドキドキして、{name}のことが頭から離れないの。', chinese: '今夜……不知為何心一直撲通跳，腦海裡全都是{name}你的身影。' },
  { category: '感情', filename: '告白.mp3', japanese: '{name}……私、本当はずっとあなたのことが……好きだったの。', chinese: '{name}……我、其實一直以來……都好喜歡你。' }
];

const STANDALONE_COSTUME_VOICES = {
  home: { category: '日常', filename: '起床(甜蜜).mp3', japanese: 'ふぁあ……おはよう、{name}。髪を結んだら、朝ごはん作ってあげるね。', chinese: '哈啊……早安，{name}。等我把頭髮綁好，就為你做早餐喔。' },
  uniform: { category: '日常', filename: '02給便當.mp3', japanese: 'はい、お弁当！{name}のために作ったんだから、残さず食べてね。', chinese: '來、這是給你的便當！專門為{name}做的，要一口不剩吃完喔。' },
  cafe: { category: '日常', filename: '是否好吃的詢問.mp3', japanese: 'いらっしゃい、{name}！特製コーヒーよ、お味はどう？喜んでくれたら嬉しいな。', chinese: '歡迎光臨，{name}！這是特製咖啡喔，味道怎麼樣？你喜歡的話我就很開心了。' },
  casual: { category: '桌面互動', filename: '元氣問候07.mp3', japanese: 'ストレッチして汗を流すところよ。{name}、今日も一日元気出して行こう！', chinese: '我正在拉筋伸展流流汗呢。{name}、今天一天也要打起精神加油喔！' },
  date: { category: '感情', filename: '帶有邀請與期待的對白.mp3', japanese: '待たせちゃったかしら？今日のコーデ、どう……？今日は二人きりでずっといようね。', chinese: '讓你久等了嗎？今天的穿搭覺得如何……？今天我們要兩人一直待在一起喔。' },
  bath: { category: '桌面互動', filename: '害羞低語09(傲嬌).mp3', japanese: 'お風呂上がりで髪がまだ濡れてるの……ば、バカ、あんまり見ないでよ！', chinese: '剛洗好澡頭髮還濕濕的……笨、笨蛋，別看呆了一直盯著看啦！' },
  night: { category: '感情', filename: '捨不得回家的心情.mp3', japanese: '温かいセーター着てレコード聴いてたの。……もう少しだけ、そばにいてほしいな。', chinese: '穿著溫暖毛衣聽黑膠唱片。……希望能像這樣，再多陪我一會兒呢。' },
  beach: { category: '約會', filename: '河邊戲水.mp3', japanese: '潮風が気持ちいいわね！水が冷たくて最高よ、{name}もこっちにおいでよ！', chinese: '海風吹起來真舒服呢！水涼涼的好棒喔，{name}也快點到我身邊來呀！' },
  cosplay: { category: '約會', filename: '角色扮演(醫生).mp3', japanese: 'にゃ〜ん……ふふっ、今日は私が先生よ。どこが痛いのか診察してあげるわ。', chinese: '喵～……呵呵、今天我是專屬醫生喔。哪裡不舒服呢？讓我好好為你診察一下吧。' },
  sax: { category: '桌面互動', filename: '療育安撫04.mp3', japanese: '夕暮れの音楽室でサックスを吹いてたの。{name}のために、特別な一曲を聴かせてあげるね。', chinese: '在黃昏的音樂教室吹薩克斯風呢。為了{name}，讓我為你吹奏特別的一曲吧。' },
  yukata: { category: '約會', filename: '坐船.mp3', japanese: '夏祭りの浴衣、どうかしら？花火がきれいね、{name}……はぐれないように、手、繋いでもいいわよ。', chinese: '夏日祭典的浴衣，覺得如何呢？煙火真美呢，{name}……為了不走散，要牽手也可以喔。' },
  cafedate: { category: '桌面互動', filename: '調情互動01.mp3', japanese: 'カフェで二人きりなんて新鮮ね。このラテアート、可愛いでしょう？{name}も一口飲んでみる？', chinese: '在咖啡廳兩人獨處真新鮮呢。這個拿鐵拉花很可愛吧？{name}也要喝一口看看嗎？' },
  rock: { category: '感情', filename: '帶有彆扭與邀請 (看著我).mp3', japanese: 'たまにはこういうロックな革ジャンもいいでしょう？ほら、よそ見しないで私だけを見てなさいよ！', chinese: '偶爾穿這種搖滾風皮衣也很不錯吧？喂、別東張西望，只准看著我一個人喔！' },
  dress: { category: '桌面互動', filename: '害羞低語11.mp3', japanese: '窓辺の風が気持ちいいわね。エメラルドグリーンのワンピース、{name}のために着てみたのよ。', chinese: '窗邊的微風真舒服呢。這件翡翠綠荷葉洋裝，是為了{name}特別換上的喔。' },
  schoolpov: { category: '感情', filename: '靠近你.mp3', japanese: 'もう、ネクタイが曲がってるわよ……じっとしてて、{name}。近くで見ると、ちょっとドキドキしちゃうわね。', chinese: '真是的，領帶都歪掉囉……別亂動喔，{name}。這麼近看著你，心跳稍微有點加速了呢。' },
  bunny: { category: '感情', filename: '帶有誘惑與挑逗的對白.mp3', japanese: 'しーっ、これは{name}だけのヒミツよ……？純白のバニー姿、そんなに目を丸くして見ないでよ。', chinese: '噓——這是只屬於{name}的秘密喔……？純白兔女郎的打扮，別瞪大眼睛一直盯著看啦。' },
  work_ol: { category: '桌面互動', filename: '療育安撫06.mp3', japanese: 'お疲れ様、{name}！今日はあなたの専属秘書として、スケジュールも体調もバッチリ管理してあげるわよ。', chinese: '辛苦了，{name}！今天我是你的專屬 OL 小秘書，行程和身體狀況都會幫你完美打理好喔。' },
  guitar: { category: '桌面互動', filename: '療育安撫05.mp3', japanese: 'たまにはアコースティックギターの弾き語りもいいでしょう？{name}のために作ったメロディ、聴いててね。', chinese: '偶爾像這樣彈木吉他自彈自唱也很不錯吧？這是我為{name}寫的旋律，要專心聽喔。' },
  strawhat: { category: '配樂', filename: 'Kimagure Orange Road OST - A-22 Akai Mugiwara Boushi.mp3', japanese: 'あの夏、風が飛ばした赤い麦わら帽子……{name}が受け止めてくれたから、今の私たちがいるのよね。', chinese: '那年夏天被海風吹走的紅色草帽……正因為有{name}接住了它，才會有現在的我們呢。' },
  boyfriend_shirt: { category: '感情', filename: '被盯著看害羞.mp3', japanese: '{name}のワイシャツ、ちょっと大きすぎるわね……もう、そんなにじっと見ないでよ、恥ずかしいじゃない……', chinese: '{name}的白襯衫穿起來有點太大件了呢……真是的，別那樣一直盯著看啦，我會害羞的……' },
  maid_witch: { category: '約會', filename: '角色扮演(醫生)02.mp3', japanese: 'トリック・オア・トリート！今夜は魔法使いまどかよ、{name}。イタズラされたくなかったら、もっと甘やかしてよね！', chinese: '不給糖就搗蛋！今晚我是小魔女まどか喔，{name}。不想被我惡作劇的話，就多寵我一點吧！' },
  evening_gown: { category: '感情', filename: '心動的夜晚，無法控制自己愛的心意.mp3', japanese: '今夜は特別な記念日だから、ゴールドのドレスを着てみたの。……ねえ{name}、今夜は私から目を離さないでね。', chinese: '今晚是特別的紀念日，所以我換上了這襲金色禮服。……吶、{name}，今晚可別把視線從我身上移開喔。' }
};

const STANDALONE_ACTION_VOICES = {
  bento: [
    { category: '日常', filename: '01(吃便當).mp3', japanese: '{name}、はい、お弁当！ちゃんと全部食べて、午後からも頑張ってね！', chinese: '{name}、來，便當給你！要乖乖全部吃光，下午也要繼續加油喔！', costumeId: 'uniform', sceneImage: 'assets/pov_photos/pov_12_morning_kitchen.webp' },
    { category: '日常', filename: '02給便當.mp3', japanese: 'はい、これ今日の愛妻弁当よ🍱 {name}の好きなものばかり詰めたんだから、残さず食べてね！', chinese: '來，這是今天的愛心便當喔🍱 裡面裝滿了{name}喜歡吃的菜，要全部吃光光喔！', costumeId: 'uniform', sceneImage: 'assets/pov_photos/pov_12_morning_kitchen.webp' },
    { category: '日常', filename: '出門前拿便當(甜蜜).mp3', japanese: '{name}、お弁当持った？私が早起きして作ったんだから、お昼に食べるの楽しみにしててね💖', chinese: '{name}、便當拿了嗎？這可是我早起做的喔，中午吃的時候要好好期待一下呢💖', costumeId: 'home', sceneImage: 'assets/pov_photos/pov_12_morning_kitchen.webp' }
  ],
  curry: [
    { category: '日常', filename: '邀請吃咖哩飯.mp3', japanese: 'お腹空いたでしょう？今夜は特製カレーよ🍛！おかわりたくさんあるからね！', chinese: '肚子餓了吧？今晚是特製咖哩喔🍛！鍋子裡還有很多，儘管續碗喔！', costumeId: 'home', sceneImage: 'assets/pov_photos/pov_12_morning_kitchen.webp' },
    { category: '日常', filename: '是否好吃的詢問.mp3', japanese: 'はい、あーんして！{name}のためにじっくり煮込んだ特製カレーよ、お味はどう？', chinese: '來、張開嘴巴「啊～」！這是為了{name}細火慢燉的特製咖哩喔，味道怎麼樣？', costumeId: 'home', sceneImage: 'assets/pov_photos/pov_12_morning_kitchen.webp' }
  ],
  confess: [
    { category: '感情', filename: '告白.mp3', japanese: '{name}……私、本当はずっとあなたのことが……好きだったの。誰よりも愛してるわ💖', chinese: '{name}……我、其實一直以來……都好喜歡你。我比任何人都還要愛你💖', costumeId: 'evening_gown', sceneImage: 'assets/pov_photos/pov_18_golden_gown.webp' },
    { category: '感情', filename: '心動的夜晚，無法控制自己愛的心意.mp3', japanese: '今夜は……なんだか胸がドキドキして、{name}のことが頭から離れないの。ずっと私のそばにいてね。', chinese: '今夜……不知為何心一直撲通跳，腦海裡全都是{name}你的身影。要一直待在我身邊喔。', costumeId: 'evening_gown', sceneImage: 'assets/pov_photos/pov_18_golden_gown.webp' },
    { category: '感情', filename: '靠近你.mp3', japanese: 'もっと近くにおいでよ、{name}……あなたの温もり、ずっとこうして感じていたいな💖', chinese: '再靠近我一點嘛，{name}……好想一直像這樣感受著你的溫暖呢💖', costumeId: 'schoolpov', sceneImage: 'assets/pov_photos/pov_01_tie.webp' }
  ],
  comfort: [
    { category: '桌面互動', filename: '療育安撫01剪前段.mp3', japanese: '大丈夫よ、{name}。私がずっとそばにいるから、安心して。無理しないでね🌸', chinese: '沒事的喔，{name}。我會一直陪在你的身邊，放心吧。別太勉強自己喔🌸', costumeId: 'home', sceneImage: 'assets/costumes/variant_home_curtain.webp' },
    { category: '桌面互動', filename: '療育安撫04.mp3', japanese: 'お疲れ様、{name}。無理しすぎよ、あなた。ほら、少し肩の力を抜いて、深呼吸して？', chinese: '辛苦了，{name}。你太勉強自己了啦。來，稍微把肩膀放鬆，深呼吸一下好嗎？', costumeId: 'home', sceneImage: 'assets/costumes/variant_home_curtain.webp' },
    { category: '日常', filename: '怎麼了+沒事吧+抱抱(對象).mp3', japanese: 'どうしたの、{name}？大丈夫？……おいで、ぎゅっと抱きしめてあげるから、もう安心よ🫂', chinese: '怎麼了，{name}？沒事吧？……過來吧，讓我緊緊抱住你，已經沒事了喔🫂', costumeId: 'home', sceneImage: 'assets/pov_photos/pov_13_morning_wakeup.jpg' },
    { category: '桌面互動', filename: '療育安撫06.mp3', japanese: '大丈夫。私がついてるじゃない。ほら、{name}、私に何でも話してみて？', chinese: '沒事的。不是有我在身邊嗎？來，{name}，有什麼事都儘管跟我說吧？', costumeId: 'work_ol', sceneImage: 'assets/pov_photos/pov_21_office_ol.webp' }
  ],
  sleep: [
    { category: '日常', filename: '想要一起睡覺(害羞版).mp3', japanese: '{name}、そろそろおやすみの時間ね。……今夜は、もっとぎゅっとしててほしいな🌙', chinese: '{name}、差不多該休息睡覺了呢。……今晚、希望能被你抱得更緊一點呢🌙', costumeId: 'night', sceneImage: 'assets/costumes/variant_night_blue.webp' },
    { category: '日常', filename: '想要一起睡覺(強烈版).mp3', japanese: 'ねえ、{name}。まだ起きてるの？早くベッドに入りましょ……おやすみのキス、してあげるから💋', chinese: '吶、{name}。還醒著嗎？快點進被窩躺好嘛……我會給你一個晚安之吻喔💋', costumeId: 'boyfriend_shirt', sceneImage: 'assets/pov_photos/pov_20_boyfriend_shirt.webp' }
  ]
};

const STANDALONE_BEDTIME_VOICES = [
  { category: '日常', filename: '想要一起睡覺(害羞版).mp3', japanese: '{name}……もう遅い時間よ？そろそろおやすみの時間じゃない？……今夜は、もっとぎゅっとしててほしいな🌙', chinese: '{name}……已經很晚囉？差不多該休息睡覺了吧？……今晚、好希望能被你抱得更緊一點呢🌙' },
  { category: '日常', filename: '想要一起睡覺(強烈版).mp3', japanese: 'ねえ、{name}。早くベッドに入りましょ……おやすみのキス、してあげるから💋', chinese: '吶、{name}。快點進被窩躺好嘛……我會給你一個晚安之吻喔💋' },
  { category: '日常', filename: '不要了啦~不過再一下下沒關係.mp3', japanese: 'もう……夜更かしはダメって言ったのに。でも、{name}と一緒なら……もう少しだけ一緒にいてもいいよ💖', chinese: '真是的……明明說過不能熬夜的。不過、如果是跟{name}在一起的話……再陪你一下下也沒關係喔💖' },
  { category: '感情', filename: '心動的夜晚，無法控制自己愛的心意.mp3', japanese: '今夜は……なんだか胸がドキドキして、{name}のことが頭から離れないの。……早くそばに来て？', chinese: '今夜……不知為何心一直撲通跳，腦海裡全都是{name}你的身影。……快點來到我身邊好嗎？' }
];

const STANDALONE_WHATSUP_VOICES = [
  { category: '日常', filename: '怎麼了+沒事吧+抱抱(對象).mp3', japanese: 'どうしたの、{name}？大丈夫？……おいで、ぎゅっと抱きしめてあげるから、何でも私に話してね。', chinese: '怎麼了，{name}？還好嗎？……過來吧，讓我緊緊抱住你，有什麼心事都可以跟我說喔。' },
  { category: '桌面互動', filename: '療育安撫01剪前段.mp3', japanese: 'お疲れ様、{name}。無理しすぎよ、あなた。ほら、少し肩の力抜いて、私の隣で休んでね。', chinese: '辛苦了，{name}。你太勉強自己了啦。來，稍微把肩膀放鬆，在我身邊休息一下吧。' },
  { category: '日常', filename: '好痛(關心你).mp3', japanese: 'えっ、大丈夫！？どこか痛いの、{name}？心配させないでよ……ほら、見せてごらんなさい。', chinese: '咦、沒事吧！？哪裡不舒服嗎，{name}？別讓我擔心嘛……來，快讓我看看。' }
];

function formatStandaloneVoiceItem(item, customName) {
  const name = customName || getEffectiveUserName();
  const ja = (item.japanese || '').replace(/\{name\}/g, name);
  const zh = (item.chinese || '').replace(/\{name\}/g, name);
  return {
    ...item,
    japanese: ja,
    chinese: zh,
    fullText: `${ja}\n（${zh}）`,
    audioUrl: `assets/audio/${encodeURIComponent(item.category)}/${encodeURIComponent(item.filename)}`
  };
}

// 離線/雲端智慧情境對話庫 + 支援瀏覽器直連 Gemini API (多模型自動容錯佇列)
const STANDALONE_GEMINI_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemma-4-26b-a4b-it'
];

function pickContextualAuthenticVoice(text, replyText, fallbackModeInfo) {
  const combined = `${text || ''} ${replyText || ''}`;
  let category = (fallbackModeInfo && fallbackModeInfo.voiceCategory) || '桌面互動';
  let file = (fallbackModeInfo && fallbackModeInfo.voiceFile) || '調情互動02.mp3';

  if (/(早安|おはよう|朝|起き)/i.test(combined)) {
    category = '日常';
    file = '起床(甜蜜).mp3';
  } else if (/(便當|弁当|出門|いってらっしゃい)/i.test(combined)) {
    category = '日常';
    file = Math.random() < 0.5 ? '01(吃便當).mp3' : '出門前拿便當(甜蜜).mp3';
  } else if (/(咖哩|カレー|晚餐|お腹空)/i.test(combined)) {
    category = '日常';
    file = '邀請吃咖哩飯.mp3';
  } else if (/(晚安|おやすみ|睡|眠|ベッド)/i.test(combined)) {
    category = '日常';
    file = Math.random() < 0.5 ? '想要一起睡覺(害羞版).mp3' : '晚安.mp3';
  } else if (/(累|辛苦|壓力|加班|お疲れ|休んで|よしよし|大丈夫)/i.test(combined)) {
    const comfortPool = [
      { category: '桌面互動', file: '療育安撫01剪前段.mp3' },
      { category: '桌面互動', file: '療育安撫04.mp3' },
      { category: '日常', file: '怎麼了+沒事吧+抱抱(對象).mp3' }
    ];
    const p = comfortPool[Math.floor(Math.random() * comfortPool.length)];
    category = p.category;
    file = p.file;
  } else if (/(咖啡|コーヒー|Abcb|ラテ|茶|待辦|To-Do|スケジュール)/i.test(combined)) {
    category = '桌面互動';
    file = Math.random() < 0.5 ? '調情互動02.mp3' : '療育安撫06.mp3';
  } else if (/(撒嬌|抱|ぎゅっ|甘え|寂し|手、繋)/i.test(combined)) {
    category = Math.random() < 0.5 ? '桌面互動' : '感情';
    file = category === '桌面互動' ? '害羞低語11.mp3' : '靠近你.mp3';
  } else if (/(愛|喜歡|好き|ドキドキ|キス|親|告白)/i.test(combined)) {
    category = '感情';
    file = Math.random() < 0.5 ? '告白.mp3' : '心動的夜晚，無法控制自己愛的心意.mp3';
  } else {
    const pool = [
      { category: '桌面互動', file: '調情互動01.mp3' },
      { category: '桌面互動', file: '調情互動02.mp3' },
      { category: '桌面互動', file: '調情互動03.mp3' },
      { category: '桌面互動', file: '害羞低語11.mp3' },
      { category: '桌面互動', file: '療育安撫06.mp3' },
      { category: '感情', file: '靠近你.mp3' }
    ];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    category = picked.category;
    file = picked.file;
  }
  return {
    category,
    filename: file,
    audioUrl: `assets/audio/${encodeURIComponent(category)}/${encodeURIComponent(file)}`
  };
}

function recordStandaloneChatMemory(mem, userMessage, assistantReply, aiMemoryNote, affectionDelta = 3, skipFactExtraction = false) {
  if (!Array.isArray(mem.conversationLog)) mem.conversationLog = [];
  const nowStr = formatMemoryTimestamp();
  mem.conversationLog.push({ role: 'user', content: userMessage, timestamp: nowStr, affectionDelta });
  mem.conversationLog.push({ role: 'assistant', content: assistantReply, timestamp: nowStr });
  if (mem.conversationLog.length > 60) {
    mem.conversationLog = mem.conversationLog.slice(-60);
  }
  if (!Array.isArray(mem.memoryFacts)) mem.memoryFacts = [];
  if (!skipFactExtraction) {
    const candidateFacts = extractFactsFromUserMessage(userMessage);
    if (aiMemoryNote && typeof aiMemoryNote === 'string' && aiMemoryNote.trim().length >= 2) {
      const cleanNote = aiMemoryNote.trim();
      if (!detectAndExtractTodoCommand(cleanNote) && !/(?:待辦|代辦|提醒|開會|行程|鬧鐘)/i.test(cleanNote)) {
        candidateFacts.push({ category: 'ai_note', content: cleanNote });
      }
    }
    for (const cf of candidateFacts) {
      const clean = String(cf.content || '').trim();
      if (!clean) continue;
      const exists = mem.memoryFacts.some(f => (f.content || f.text || f.fact) === clean);
      if (!exists) {
        mem.memoryFacts.unshift({
          id: 'fact_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          content: clean,
          text: clean,
          fact: clean,
          category: cf.category || 'auto',
          createdAt: nowStr
        });
      }
    }
  }
  return saveOfflineMemoryState(mem);
}

async function generateStandaloneReply(message, history, userName = 'リンシ', onStream = null) {
  const text = (message || '').trim();
  const lowerMsg = text.toLowerCase();
  const st = getOfflineAssistantState();
  const modeInfo = st.currentModeInfo || OFFLINE_COUPLE_MODES[0];
  let mem = getOfflineMemoryState();
  const prevLevel = (mem.levelInfo && mem.levelInfo.level) || getAffectionLevelInfo(mem.affectionScore).level;
  const affectionDelta = evaluateChatAffectionDelta(text);
  mem.affectionScore = (mem.affectionScore || 320) + affectionDelta;
  mem.totalChats = (mem.totalChats || 10) + 1;
  mem = saveOfflineMemoryState(mem);
  const lv = mem.levelInfo;
  const leveledUp = lv.level > prevLevel;

  // 若使用者在永久記憶中設定了專屬稱呼（如：叫我老公、稱呼我為親愛的），自動套用該稱呼
  const effectiveUserName = getEffectiveUserName(userName);

  // 1A. 自然語言設鬧鐘（例：「設鬧鐘明天7點叫我」「7點半叫我起床」）
  const isAlarmCommand = /(鬧鐘|目覚まし|アラーム|叫我起床|叫醒我|喚醒|起こして|Morning\s*call)/i.test(text) ||
    ((/起床|醒來|早起/.test(text)) && (/提醒|設|定|叫我|[0-9一二兩三四五六七八九十]+\s*(?:點|点|時|:|：)/.test(text)));

  if (isAlarmCommand) {
    const timeStr = extractTimeFromText(text) || '07:30';
    let alarmMode = 'sweet';
    if (/強烈|傲嬌|兇|大聲|ツンデレ/.test(text)) alarmMode = 'tsundere';
    else if (/便當|お弁当/.test(text)) alarmMode = 'bento';
    const newAlarm = { id: 'alarm_' + Date.now(), time: timeStr, label: `☀️ まどか專屬早晨喚醒 (${timeStr})`, mode: alarmMode, enabled: true, sceneImage: 'assets/pov_photos/pov_13_morning_wakeup.jpg', lastTriggeredDate: '' };
    st.alarms.push(newAlarm);
    saveOfflineAssistantState(st);
    assistantState = st;
    if (typeof renderAssistantAllUI === 'function') renderAssistantAllUI();

    const reply = `わかったわ、${effectiveUserName}！⏰ ${timeStr} に目覚ましアラームをセットしたわよ（スマホでも私が責任もって起こしてあげるからね💖）\n（我知道了，${effectiveUserName}！已經幫你設定好 ${timeStr} 的早晨喚醒鬧鐘囉，我會在手機裡準時叫你起床喔💖）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta, true);
    return {
      reply,
      assistantAction: { type: 'alarm_added', alarm: newAlarm },
      assistantState: st,
      sceneImage: 'assets/pov_photos/pov_13_morning_wakeup.jpg',
      voice: { category: '日常', filename: '起床(甜蜜).mp3', audioUrl: 'assets/audio/%E6%97%A5%E5%B8%B8/%E8%B5%B7%E5%BA%8A(%E7%94%9C%E8%9C%9C).mp3' },
      memory: mem,
      affectionDelta
    };
  }

  // 1B. 自然語言新增待辦事項（例：「加待辦 下午3點開會」「提醒我下午3點開會」「下午3點開會」「幫我記一下買咖啡」）
  const parsedTodo = detectAndExtractTodoCommand(text);
  if (parsedTodo) {
    const newTodo = {
      id: 'todo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title: parsedTodo.title,
      category: parsedTodo.category,
      time: parsedTodo.time,
      reminderTime: parsedTodo.reminderTime,
      completed: false,
      sceneImage: parsedTodo.sceneImage,
      createdAt: new Date().toISOString()
    };
    st.todos.unshift(newTodo);
    saveOfflineAssistantState(st);
    assistantState = st;
    if (typeof renderAssistantAllUI === 'function') renderAssistantAllUI();

    const timeNoteJa = newTodo.reminderTime ? `⏰ ${newTodo.reminderTime} になったらちゃんと声をかけるわね！` : '終わったら私に教えてね、たっぷり褒めてあげるから！';
    const timeNoteZh = newTodo.reminderTime ? `到了 ⏰ ${newTodo.reminderTime} 我會準時提醒你的！` : '完成之後記得告訴我，我會好好誇獎你的喔！';
    const reply = `了解よ、${effectiveUserName}！📝「待辦事項提醒」リストに「${newTodo.title}」を追加しておいたわ。${timeNoteJa}\n（收到囉，${effectiveUserName}！已經幫你在「待辦事項提醒」列表加上「${newTodo.title}」了。${timeNoteZh}）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta, true);
    return {
      reply,
      assistantAction: { type: 'todo_added', todo: newTodo },
      assistantState: st,
      sceneImage: newTodo.sceneImage,
      voice: { category: '桌面互動', filename: '療育安撫06.mp3', audioUrl: 'assets/audio/%E6%A1%8C%E9%9D%A2%E4%BA%92%E5%8B%95/%E7%99%82%E8%82%B2%E5%AE%89%E6%92%AB06.mp3' },
      memory: mem,
      affectionDelta
    };
  }

  // 檢查是否要求發送自拍/照片
  const isPhotoReq = /(自拍|拍照|拍張照|照片|寫真|看你|看看你|穿什麼|セルフィー|写真)/i.test(text);
  let matchedPhoto = null;
  if (isPhotoReq) {
    const bundle = await loadCloudBundle();
    const photos = (bundle && bundle.pov && Array.isArray(bundle.pov.photos)) ? bundle.pov.photos : [];
    if (photos.length > 0) {
      const byCostume = photos.filter(p => p.costumeId === currentConfig.currentCostume);
      const pool = byCostume.length > 0 ? byCostume : photos;
      matchedPhoto = pool[Math.floor(Math.random() * pool.length)];
    }
  }

  // 預先從此句對話萃取永久記憶（例如使用者剛說「記住我喜歡吃拉麵」），讓當次回覆就能立刻生效
  const preExtracted = extractFactsFromUserMessage(text);
  if (preExtracted.length > 0) {
    for (const cf of preExtracted) {
      const clean = String(cf.content || '').trim();
      if (clean && !mem.memoryFacts.some(f => (f.content || f.text || f.fact) === clean)) {
        mem.memoryFacts.unshift({
          id: 'fact_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          content: clean,
          text: clean,
          fact: clean,
          category: cf.category || 'auto',
          createdAt: formatMemoryTimestamp()
        });
      }
    }
    mem = saveOfflineMemoryState(mem);
  }

  // 2. 若使用者在設定中填入了 Gemini API Key，瀏覽器直連 Google Gemini 雲端 AI（多模型自動容錯）
  const savedCfg = (() => {
    try { return JSON.parse(localStorage.getItem(OFFLINE_KEYS.CONFIG) || '{}'); } catch (e) { return {}; }
  })();
  const apiKey = (savedCfg.geminiApiKey || currentConfig.geminiApiKey || '').replace(/\s+/g, '');

  if (apiKey && navigator.onLine) {
    const factsSummary = Array.isArray(mem.memoryFacts) && mem.memoryFacts.length > 0
      ? mem.memoryFacts.slice(0, 15).map((f, i) => `  ${i + 1}. ${f.content || f.text || f.fact}`).join('\n')
      : `  1. 最喜歡與${effectiveUserName}一起聽音樂、喝 Abcb 咖啡`;

    const levelUpInstruction = leveledUp
      ? `\n【🎉 關係升溫特別事件】：你們的好感度剛剛突破門檻，關係正式升級為「${lv.badge}（${lv.titleJa}）」！請在回覆中開心地向對方提起我們關係更進一步的喜悅！`
      : '';

    const sysPrompt = `你是日本經典動漫《古靈精怪 (きまぐれオレンジ☆ロード)》的女主角「鮎川圓 (鮎川まどか)」，現在是「${effectiveUserName}」的親密伴侶與隨身秘書。
【目前兩人關係階段（隨好感度動態變化）】：${lv.badge}（日文：${lv.titleJa}，好感度 ${mem.affectionScore}pt，相伴第 ${mem.daysTogether} 天）
- 關係描述：${lv.descZh}
- 親密度與語氣指引：${lv.promptTone}${levelUpInstruction}
【目前戀人互動模式】：${modeInfo.titleZh}（${modeInfo.descZh}）

【📌 你永遠記住的關於「${effectiveUserName}」的永久記憶與設定（請務必遵守並在對話中自然體現！）】：
${factsSummary}
（※重要：若永久記憶中有對方設定的偏好、約定、生日、身份或特殊相處要求，請百分之百遵照執行；若對方問你記不記得，請明確說出上面的記憶內容！）

【語氣與回覆格式（嚴格遵守）】：
1. 一律使用「兩行雙語格式」回覆（2~3 句話，自然親密、符合目前 Lv.${lv.level}「${lv.titleZh}」的關係深度）：
   第 1 行：日文原文（成熟的女性語氣：〜わ、〜わよ、〜かしら、〜ね、〜でしょう，稱呼對方為「${effectiveUserName}」）。
   第 2 行：繁體中文翻譯，必須完整包在全角括號內，例如：（……）
2. 若對話中適合換裝或對方要求換裝，請在第 2 行結尾加上標籤（擇一）：
   [COSTUME:uniform] [COSTUME:schoolpov] [COSTUME:cafe] [COSTUME:cafedate] [COSTUME:casual] [COSTUME:date] [COSTUME:bath] [COSTUME:night] [COSTUME:home] [COSTUME:beach] [COSTUME:cosplay] [COSTUME:sax] [COSTUME:yukata] [COSTUME:rock] [COSTUME:dress] [COSTUME:bunny] [COSTUME:work_ol] [COSTUME:guitar] [COSTUME:strawhat] [COSTUME:boyfriend_shirt] [COSTUME:maid_witch] [COSTUME:evening_gown]
3. 若對方要求新增「待辦事項、行程提醒、幾點要做某事」（例如開會、買東西、運動、看醫生），請務必在第 2 行結尾加上 [TODO:HH:MM|待辦事項名稱]（若無指定時間則寫 [TODO:|待辦事項名稱]），系統會自動加入「待辦事項提醒」列表！切勿將待辦事項寫入 [MEMORY:...]。
4. 若對方告訴了你屬於長久性的個人喜好、生日、稱呼設定或希望永遠記住的伴侶設定，才在第 2 行結尾加上 [MEMORY:簡短記憶摘要]。`;

    // 整理多輪歷史對話，避免重複塞入最後一筆 user 訊息並確保 user/model 角色交替
    const historyArr = Array.isArray(history) ? history.slice(-8) : [];
    const contents = [];
    for (const h of historyArr) {
      if (!h || !h.content) continue;
      if (h.role === 'user' && h.content.trim() === text) continue;
      const mappedRole = h.role === 'assistant' ? 'model' : 'user';
      if (contents.length > 0 && contents[contents.length - 1].role === mappedRole) {
        contents[contents.length - 1].parts[0].text += `\n${h.content}`;
      } else {
        contents.push({ role: mappedRole, parts: [{ text: h.content }] });
      }
    }
    if (contents.length > 0 && contents[0].role !== 'user') {
      contents.shift();
    }
    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents[contents.length - 1].parts[0].text += `\n${text}`;
    } else {
      contents.push({ role: 'user', parts: [{ text }] });
    }

    for (const model of STANDALONE_GEMINI_MODELS) {
      try {
        const isGemma = model.startsWith('gemma-');
        const payload = isGemma
          ? {
              contents: [
                { role: 'user', parts: [{ text: `${sysPrompt}\n\n使用者「${effectiveUserName}」對妳說：${text}` }] }
              ],
              generationConfig: { temperature: 0.85, maxOutputTokens: 450 }
            }
          : {
              systemInstruction: { parts: [{ text: sysPrompt }] },
              contents,
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: 450,
                topP: 0.95,
                ...(model.startsWith('gemini-3') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
              }
            };

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        const useStream = typeof onStream === 'function';
        const endpoint = useStream ? 'streamGenerateContent?alt=sse&' : 'generateContent?';
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:${endpoint}key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
          }
        );
        clearTimeout(timer);

        if (!geminiRes.ok) {
          console.warn(`[Standalone Gemini] Model ${model} returned HTTP ${geminiRes.status}`);
          continue;
        }

        let candidateText = '';
        if (useStream && geminiRes.body && typeof geminiRes.body.getReader === 'function') {
          const reader = geminiRes.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let sseBuffer = '';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const lines = sseBuffer.split(/\r?\n/);
            sseBuffer = lines.pop() || '';
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr || jsonStr === '[DONE]') continue;
              try {
                const chunkData = JSON.parse(jsonStr);
                const chunkText = chunkData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                if (chunkText) {
                  candidateText += chunkText;
                  const cleanPreview = candidateText
                    .replace(/\[(TODO|MEMORY|PHOTO|COSTUME):[^\]]*\]?/gi, '')
                    .trim();
                  if (cleanPreview) onStream(cleanPreview);
                }
              } catch (_) {}
            }
          }
        } else {
          const gData = await geminiRes.json();
          candidateText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        }
        if (!candidateText) continue;

        let fullReply = candidateText.trim();
        let aiMemoryNote = null;
        let aiTodoAction = null;

        // 支援 AI 自動識別並寫入「待辦事項提醒」列表
        const todoMatch = fullReply.match(/\[TODO:(.*?)\]/i);
        if (todoMatch && todoMatch[1]) {
          const rawTodoSpec = todoMatch[1].trim();
          const parts = rawTodoSpec.split('|');
          const tTime = (parts.length > 1 ? parts[0].trim() : extractTimeFromText(rawTodoSpec)) || extractTimeFromText(text) || '';
          const tTitle = (parts.length > 1 ? parts.slice(1).join('|').trim() : rawTodoSpec) || text;
          const tCat = inferTodoCategory(tTitle);
          const newTodo = {
            id: 'todo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            title: tTitle,
            category: tCat,
            time: tTime,
            reminderTime: tTime,
            completed: false,
            sceneImage: getTodoSceneImage(tCat),
            createdAt: new Date().toISOString()
          };
          st.todos.unshift(newTodo);
          saveOfflineAssistantState(st);
          assistantState = st;
          if (typeof renderAssistantAllUI === 'function') renderAssistantAllUI();
          aiTodoAction = { type: 'todo_added', todo: newTodo };
          fullReply = fullReply.replace(/\[TODO:.*?\]/gi, '').trim();
        }

        const memMatch = fullReply.match(/\[MEMORY:(.*?)\]/i);
        if (memMatch && memMatch[1]) {
          if (!aiTodoAction) {
            aiMemoryNote = memMatch[1].trim();
          }
          fullReply = fullReply.replace(/\[MEMORY:.*?\]/gi, '').trim();
        }
        fullReply = fullReply.replace(/\[PHOTO:.*?\]/gi, '').trim();

        const lines = fullReply.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length >= 2) {
          let line1 = lines[0];
          let line2 = lines[1];
          if (!line2.startsWith('（') && !line2.startsWith('(')) {
            const costMatch = line2.match(/\[COSTUME:([a-zA-Z0-9_-]+)\]/i);
            if (costMatch) {
              line2 = `（${line2.replace(/\[COSTUME:.*?\]/gi, '').trim()}）${costMatch[0]}`;
            } else {
              line2 = `（${line2}）`;
            }
          }
          fullReply = `${line1}\n${line2}`;
        }

        mem = recordStandaloneChatMemory(mem, text, fullReply, aiMemoryNote, affectionDelta, Boolean(aiTodoAction));
        return {
          reply: fullReply,
          ttsText: (lines[0] || fullReply).replace(/\[COSTUME:.*?\]/gi, '').trim(),
          photo: matchedPhoto || null,
          assistantAction: aiTodoAction || null,
          assistantState: aiTodoAction ? st : undefined,
          sceneImage: aiTodoAction ? aiTodoAction.todo.sceneImage : undefined,
          voice: pickContextualAuthenticVoice(text, fullReply, modeInfo),
          memory: mem,
          affectionDelta,
          leveledUp,
          source: 'gemini_direct',
          model
        };
      } catch (err) {
        console.warn(`[Standalone Gemini] Model ${model} error:`, err.message);
      }
    }
  }

  // 3. 智慧本機情境與換裝對話池（當未設定 API Key 或離線時，同樣完整支援永久記憶與好感度關係階段！）
  if (/(記得|記憶|好感度|認識幾天|陪我幾天|什麼關係|我們的關係|覚えて)/i.test(text)) {
    const topFacts = (mem.memoryFacts && mem.memoryFacts.length > 0)
      ? mem.memoryFacts.slice(0, 3).map(f => `「${f.content || f.text || f.fact}」`).join('、')
      : '「あなたと過ごした大切な時間」';
    const reply = `もちろん全部覚えてるわよ、${effectiveUserName}！今の私たちは「${lv.titleJa}（${lv.badge}・好感度 ${mem.affectionScore}pt）」でしょう？${topFacts}ってことも、ちゃんと心に刻んでるから💖\n（我當然全都記得喔，${effectiveUserName}！現在的我們可是「${lv.badge}（好感度 ${mem.affectionScore}pt）」呢！${topFacts}這些事，我也全都深深記在心底喔💖）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: pickContextualAuthenticVoice(text, reply, modeInfo),
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }

  if (preExtracted.length > 0) {
    const newFactStr = preExtracted.map(f => f.content).join('、');
    const reply = `ちゃんと心に刻んだわよ、${effectiveUserName}！「${newFactStr}」ね。今の私たちは「${lv.titleJa}」なんだから、あなたのことなら何でも覚えておくわ💖\n（已經好好記在心底囉，${effectiveUserName}！「${newFactStr}」對吧。現在的我們可是「${lv.titleZh}」，關於你的事我全都會記下來的💖）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: pickContextualAuthenticVoice(text, reply, modeInfo),
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }

  if (matchedPhoto) {
    const reply = `${matchedPhoto.captionJa || `ほら、${effectiveUserName}のために撮ったセルフィーよ📸`}\n（${matchedPhoto.captionZh || `給你看，這是特別為${effectiveUserName}拍的自拍照喔📸`}）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      photo: matchedPhoto,
      voice: pickContextualAuthenticVoice(text, reply, modeInfo),
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }

  const costumeKeywords = [
    { keys: ['領帶', '走廊', '放學', 'ネクタイ'], id: 'schoolpov' },
    { keys: ['制服', '水手服', '上學', '學校'], id: 'uniform' },
    { keys: ['拿鐵', '拉花', '咖啡約會'], id: 'cafedate' },
    { keys: ['咖啡', '打工', '圍裙', 'abcb'], id: 'cafe' },
    { keys: ['薩克斯', '音樂室', 'サックス', '吹奏'], id: 'sax' },
    { keys: ['浴衣', '花火', '煙火', '祭典'], id: 'yukata' },
    { keys: ['搖滾', '皮衣', '樂團', '舞台'], id: 'rock' },
    { keys: ['洋裝', '綠', '窗邊'], id: 'dress' },
    { keys: ['兔女郎', '兔耳', 'バニー', 'bunny'], id: 'bunny' },
    { keys: ['健身', '運動', '體操'], id: 'casual' },
    { keys: ['約會', '出門', '私服', '車站', '逛街'], id: 'date' },
    { keys: ['洗澡', '泡澡', '浴巾', '沐浴', '浴室'], id: 'bath' },
    { keys: ['毛衣', '唱片'], id: 'night' },
    { keys: ['居家', '做飯', '咖哩', '家裡'], id: 'home' },
    { keys: ['海灘', '泳裝', '比基尼', '海邊', '夏天', '游泳'], id: 'beach' },
    { keys: ['貓娘', 'cosplay', '角色扮演', '貓耳'], id: 'cosplay' },
    { keys: ['辦公室', '秘書', 'ol', '窄裙', '套裝', '上班'], id: 'work_ol' },
    { keys: ['吉他', '彈唱', '民謠'], id: 'guitar' },
    { keys: ['草帽', '白洋裝'], id: 'strawhat' },
    { keys: ['男友襯衫', '白襯衫', '大襯衫'], id: 'boyfriend_shirt' },
    { keys: ['魔女', '萬聖節', '女僕'], id: 'maid_witch' },
    { keys: ['晚禮服', '金色禮服', '禮服', '盛裝'], id: 'evening_gown' }
  ];
  for (const item of costumeKeywords) {
    if (item.keys.some(k => lowerMsg.includes(k))) {
      const cObj = COSTUMES.find(c => c.id === item.id);
      if (cObj && cObj.reaction) {
        const reply = `${cObj.reaction.replace(/リンシ/g, effectiveUserName)} [COSTUME:${cObj.id}]`;
        mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
        return {
          reply,
          voice: pickContextualAuthenticVoice(text, reply, modeInfo),
          memory: mem,
          affectionDelta,
          leveledUp
        };
      }
    }
  }

  if (/(早安|おはよう|早上好|起床)/i.test(text)) {
    const reply = `おはよう、${effectiveUserName}☀️ よく眠れたかしら？今日もあなたの「${lv.titleJa}」として、ずっとスマホの中で隣にいるからね。\n（早安，${effectiveUserName}☀️ 睡得好嗎？今天我也會作為你的「${lv.titleZh}」，一直在手機裡陪在你身邊喔。）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: { category: '日常', filename: '起床(甜蜜).mp3', audioUrl: 'assets/audio/%E6%97%A5%E5%B8%B8/%E8%B5%B7%E5%BA%8A(%E7%94%9C%E8%9C%9C).mp3' },
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }
  if (/(晚安|おやすみ|想睡|睡覺|睡囉)/i.test(text)) {
    const reply = `おやすみなさい、${effectiveUserName}🌙 ほら、私の膝まくらでゆっくり目を閉じて……いい夢を見てね💖\n（晚安，${effectiveUserName}🌙 來，枕在我的膝蓋上慢慢閉上眼睛吧……祝你有個甜美的好夢喔💖）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: { category: '日常', filename: '想要一起睡覺(害羞版).mp3', audioUrl: 'assets/audio/%E6%97%A5%E5%B8%B8/%E6%83%B3%E8%A6%81%E4%B8%80%E8%B5%B7%E7%9D%A1%E8%A6%BA(%E5%AE%B3%E7%BE%9E%E7%89%88).mp3' },
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }
  if (/(累|辛苦|壓力|加班|煩|難過|疲)/i.test(text)) {
    const reply = `お疲れ様、${effectiveUserName}……無理しすぎてない？おいで、ぎゅっと抱きしめて頭を撫でてあげるから、少し休んでね。\n（辛苦了，${effectiveUserName}……有沒有太勉強自己呢？過來吧，讓我緊緊抱住你、摸摸你的頭，稍微休息一下喔。）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: { category: '桌面互動', filename: '療育安撫01剪前段.mp3', audioUrl: 'assets/audio/%E6%A1%8C%E9%9D%A2%E4%BA%92%E5%8B%95/%E7%99%82%E8%82%B2%E5%AE%89%E6%92%AB01%E5%89%AA%E5%89%8D%E6%AE%B5.mp3' },
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }
  if (/(愛你|喜歡你|想你|抱抱|親親|撒嬌|好き|愛してる|漂亮|可愛)/i.test(text)) {
    const reply = `もう、${effectiveUserName}ったら……急にそんなこと言われたら、胸がドキドキしちゃうじゃない💖 私も、「${lv.titleJa}」として誰より${effectiveUserName}のことが大好きよ。\n（真是的，${effectiveUserName}……突然聽你這麼說，心跳都加速了啦💖 身為你的「${lv.titleZh}」，我也比任何人都更喜歡${effectiveUserName}喔。）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: { category: '感情', filename: '告白.mp3', audioUrl: 'assets/audio/%E6%84%9F%E6%83%85/%E5%91%8A%E7%99%BD.mp3' },
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }
  if (/(在幹嘛|做什麼|忙嗎|現在|何してる|吃|餓|便當)/i.test(text)) {
    const reply = `レコードの整理をしながら、${effectiveUserName}のためにAbcbの特製コーヒーを淹れようと思ってたのよ☕ 一緒に一息つかない？\n（我剛才一邊整理黑膠唱片，一邊想著要為${effectiveUserName}泡杯 Abcb 特調咖啡呢☕ 要不要一起休息一下？）`;
    mem = recordStandaloneChatMemory(mem, text, reply, null, affectionDelta);
    return {
      reply,
      voice: { category: '桌面互動', filename: '調情互動02.mp3', audioUrl: 'assets/audio/%E6%A1%8C%E9%9D%A2%E4%BA%92%E5%8B%95/%E8%AA%BF%E6%83%85%E4%BA%92%E5%8B%9502.mp3' },
      memory: mem,
      affectionDelta,
      leveledUp
    };
  }

  const firstFact = (mem.memoryFacts && mem.memoryFacts[0]) ? (mem.memoryFacts[0].content || mem.memoryFacts[0].text) : '';
  const generalPool = [
    `${effectiveUserName}、何見てるの？一段落したら、Abcbで一緒にコーヒーでも飲まない？\n（${effectiveUserName}、你在看什麼呢？告一段落的話，要不要一起去 Abcb 喝杯咖啡？）`,
    `ねえ、${effectiveUserName}。さっき素敵なジャズのレコード見つけたの。今度サックスで吹いてあげるね🎷\n（吶，${effectiveUserName}。剛才找到一張很棒的爵士唱片。下次用薩克斯風吹給你聽喔🎷）`,
    `${effectiveUserName}、頑張ってるのは知ってるけど……無理は禁物よ。あなたの「${lv.titleJa}」として、ずっとそばにいるんだから💖\n（${effectiveUserName}、我知道你很努力……但別太勉強喔。身為你的「${lv.titleZh}」，我會一直陪在你身邊的💖）`,
    ...(firstFact ? [`ふふっ、${effectiveUserName}のことなら「${firstFact}」ってことも、ちゃんと覚えてるわよ💖\n（呵呵，關於${effectiveUserName}的事，像是「${firstFact}」，我也都好好記在心裡喔💖）`] : []),
    modeInfo.introReply.replace(/リンシ/g, effectiveUserName)
  ];
  const pickedReply = generalPool[Math.floor(Math.random() * generalPool.length)];
  mem = recordStandaloneChatMemory(mem, text, pickedReply, null, affectionDelta);
  return {
    reply: pickedReply,
    voice: pickContextualAuthenticVoice(text, pickedReply, modeInfo),
    memory: mem,
    affectionDelta,
    leveledUp
  };
}

const apiBridge = {
  loadConfig: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.loadConfig) return await window.madokaAPI.loadConfig();
      const data = await apiFetchJson('/api/config');
      localStorage.setItem(OFFLINE_KEYS.CONFIG, JSON.stringify(data));
      return data;
    } catch (e) {
      const cached = localStorage.getItem(OFFLINE_KEYS.CONFIG);
      return cached ? JSON.parse(cached) : currentConfig;
    }
  },
  saveConfig: async (cfg) => {
    try {
      const merged = { ...currentConfig, ...cfg };
      localStorage.setItem(OFFLINE_KEYS.CONFIG, JSON.stringify(merged));
      if (window.madokaAPI && window.madokaAPI.saveConfig) return await window.madokaAPI.saveConfig(cfg);
      return await apiFetchJson('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg)
      });
    } catch (e) {
      return { success: true, config: { ...currentConfig, ...cfg } };
    }
  },
  loadCostumes: async () => {
    try {
      const res = await fetch('costumes.json');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch (e) {}
    const bundle = await loadCloudBundle();
    if (bundle && Array.isArray(bundle.costumes) && bundle.costumes.length > 0) {
      return bundle.costumes;
    }
    return DEFAULT_COSTUMES;
  },
  chat: async (message, history, onStream) => {
    try {
      if (window.madokaAPI && window.madokaAPI.chat) return await window.madokaAPI.chat(message, history);
      return await apiFetchJson('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history })
      }, 6000);
    } catch (e) {
      return await generateStandaloneReply(message, history, currentConfig.userName || 'リンシ', onStream);
    }
  },
  generateTTS: async (text) => {
    try {
      if (window.madokaAPI && window.madokaAPI.generateTTS) return await window.madokaAPI.generateTTS(text);
      return await apiFetchJson('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      }, 4000);
    } catch (e) {
      const v = pickContextualAuthenticVoice(text, text, null);
      return { audioDataUrl: v.audioUrl, source: 'offline_cache' };
    }
  },
  getAudioLibrary: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getAudioLibrary) return await window.madokaAPI.getAudioLibrary();
      return await apiFetchJson('/api/audio/library');
    } catch (e) {
      const bundle = await loadCloudBundle();
      if (bundle && bundle.audioLibrary) return bundle.audioLibrary;
      return { bgm: [], ost: [] };
    }
  },
  getPokeVoice: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getPokeVoice) return await window.madokaAPI.getPokeVoice();
      return await apiFetchJson('/api/audio/poke');
    } catch (e) {
      const item = STANDALONE_POKE_VOICES[Math.floor(Math.random() * STANDALONE_POKE_VOICES.length)];
      return formatStandaloneVoiceItem(item);
    }
  },
  getCostumeVoice: async (costumeId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.getCostumeVoice) return await window.madokaAPI.getCostumeVoice(costumeId);
      return await apiFetchJson(`/api/audio/costume?id=${encodeURIComponent(costumeId)}`);
    } catch (e) {
      const item = STANDALONE_COSTUME_VOICES[costumeId] || STANDALONE_COSTUME_VOICES.uniform;
      return formatStandaloneVoiceItem(item);
    }
  },
  getActionVoice: async (actionId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.getActionVoice) return await window.madokaAPI.getActionVoice(actionId);
      return await apiFetchJson(`/api/audio/action?id=${encodeURIComponent(actionId)}`);
    } catch (e) {
      const pool = STANDALONE_ACTION_VOICES[actionId];
      if (Array.isArray(pool) && pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        return formatStandaloneVoiceItem(picked);
      }
      const fallback = STANDALONE_POKE_VOICES[Math.floor(Math.random() * STANDALONE_POKE_VOICES.length)];
      return formatStandaloneVoiceItem(fallback);
    }
  },
  getBedtimeVoice: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getBedtimeVoice) return await window.madokaAPI.getBedtimeVoice();
      return await apiFetchJson('/api/audio/bedtime');
    } catch (e) {
      const item = STANDALONE_BEDTIME_VOICES[Math.floor(Math.random() * STANDALONE_BEDTIME_VOICES.length)];
      return formatStandaloneVoiceItem(item);
    }
  },
  getWhatsupVoice: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getWhatsupVoice) return await window.madokaAPI.getWhatsupVoice();
      return await apiFetchJson('/api/audio/whatsup');
    } catch (e) {
      const item = STANDALONE_WHATSUP_VOICES[Math.floor(Math.random() * STANDALONE_WHATSUP_VOICES.length)];
      return formatStandaloneVoiceItem(item);
    }
  },
  minimizeWindow: () => {
    if (window.madokaAPI) window.madokaAPI.minimizeWindow();
  },
  closeWindow: () => {
    if (window.madokaAPI) window.madokaAPI.closeWindow();
    else window.close();
  },
  // 💖 永久對話記憶與好感度資料庫 API (支援雲端與離線獨立運作)
  getMemoryState: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getMemoryState) return await window.madokaAPI.getMemoryState();
      const data = await apiFetchJson('/api/memory');
      return saveOfflineMemoryState(data);
    } catch (e) {
      return getOfflineMemoryState();
    }
  },
  recordActionMemory: async (actionId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.recordActionMemory) return await window.madokaAPI.recordActionMemory(actionId);
      const data = await apiFetchJson('/api/memory/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionId })
      });
      if (data && data.memory) data.memory = saveOfflineMemoryState(data.memory);
      return data;
    } catch (e) {
      let mem = getOfflineMemoryState();
      const bonusMap = { wakeup_kiss: 10, confess: 8, bento: 6, curry: 6, sleep: 6, selfie: 6, comfort: 5, sax: 5, poke: 4 };
      const delta = bonusMap[actionId] || 5;
      mem.affectionScore = (mem.affectionScore || 320) + delta;
      mem = saveOfflineMemoryState(mem);
      return { success: true, memory: mem, affectionDelta: delta };
    }
  },
  addMemoryFact: async (fact, category = 'manual') => {
    const cleanFact = String(fact || '').trim();
    try {
      if (window.madokaAPI && window.madokaAPI.addMemoryFact) return await window.madokaAPI.addMemoryFact(cleanFact, category);
      const data = await apiFetchJson('/api/memory/fact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fact: cleanFact, category })
      });
      if (data && data.memory) data.memory = saveOfflineMemoryState(data.memory);
      return data;
    } catch (e) {
      let mem = getOfflineMemoryState();
      mem.memoryFacts = mem.memoryFacts || [];
      const exists = mem.memoryFacts.some(f => (f.content || f.text || f.fact) === cleanFact);
      if (!exists && cleanFact) {
        mem.memoryFacts.unshift({
          id: 'fact_' + Date.now(),
          content: cleanFact,
          text: cleanFact,
          fact: cleanFact,
          category,
          createdAt: formatMemoryTimestamp()
        });
        mem.affectionScore = (mem.affectionScore || 320) + 5;
      }
      mem = saveOfflineMemoryState(mem);
      return { success: true, memory: mem };
    }
  },
  deleteMemoryFact: async (factId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.deleteMemoryFact) return await window.madokaAPI.deleteMemoryFact(factId);
      const data = await apiFetchJson('/api/memory/fact/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ factId })
      });
      if (data && data.memory) data.memory = saveOfflineMemoryState(data.memory);
      return data;
    } catch (e) {
      let mem = getOfflineMemoryState();
      mem.memoryFacts = (mem.memoryFacts || []).filter(f => f.id !== factId);
      mem = saveOfflineMemoryState(mem);
      return { success: true, memory: mem };
    }
  },
  clearChatHistory: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.clearChatHistory) return await window.madokaAPI.clearChatHistory();
      const data = await apiFetchJson('/api/memory/clear-history', { method: 'POST' });
      if (data && data.memory) data.memory = saveOfflineMemoryState(data.memory);
      return data;
    } catch (e) {
      let mem = getOfflineMemoryState();
      mem.conversationLog = [];
      mem = saveOfflineMemoryState(mem);
      return { success: true, memory: mem };
    }
  },
  // 📸 情侶 POV 自拍與 PixAI 繪圖指令集 API (支援 24 張寫真完整雲端/離線存取)
  getPovData: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getPovData) return await window.madokaAPI.getPovData();
      const data = await apiFetchJson('/api/pov/data');
      localStorage.setItem(OFFLINE_KEYS.POV, JSON.stringify(data));
      return data;
    } catch (e) {
      const bundle = await loadCloudBundle();
      if (bundle && bundle.pov) return bundle.pov;
      const cached = localStorage.getItem(OFFLINE_KEYS.POV);
      return cached ? JSON.parse(cached) : { photos: [], promptCards: [] };
    }
  },
  snapPovPhoto: async (queryOrPhotoId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.snapPovPhoto) return await window.madokaAPI.snapPovPhoto(queryOrPhotoId);
      return await apiFetchJson('/api/pov/snap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queryOrPhotoId })
      });
    } catch (e) {
      const bundle = await loadCloudBundle();
      const cached = localStorage.getItem(OFFLINE_KEYS.POV);
      const parsed = (bundle && bundle.pov) ? bundle.pov : (cached ? JSON.parse(cached) : { photos: [] });
      const list = parsed.photos || [];
      const q = String(queryOrPhotoId || '').trim().toLowerCase();
      let photo = null;
      if (q && list.length > 0) {
        photo = list.find(p => p.id === queryOrPhotoId || p.costumeId === queryOrPhotoId) ||
                list.find(p => (p.titleZh && p.titleZh.toLowerCase().includes(q)) || (Array.isArray(p.keywords) && p.keywords.some(k => q.includes(k.toLowerCase()))));
      }
      if (!photo && list.length > 0) {
        photo = list[Math.floor(Math.random() * list.length)];
      }
      if (!photo) {
        photo = {
          id: 'pov_13_morning_wakeup',
          titleZh: '晨間喚醒 POV・俯身甜笑叫你起床',
          image: 'assets/pov_photos/pov_13_morning_wakeup.jpg',
          captionJa: 'ふふっ……おはよう、リンシ。外でも私の写真が見たくなったの？💖',
          captionZh: '呵呵……早安，リンシ。在外面也想看我的照片了嗎？💖',
          tts: 'ふふっ、おはよう、リンシ。'
        };
      }
      return {
        success: true,
        photo,
        replyJa: photo.captionJa,
        replyZh: photo.captionZh,
        ttsText: photo.tts || photo.captionJa
      };
    }
  },
  generatePixAIPrompt: async (sceneInput, lens, lighting) => {
    try {
      if (window.madokaAPI && window.madokaAPI.generatePixAIPrompt) return await window.madokaAPI.generatePixAIPrompt(sceneInput, lens, lighting);
      return await apiFetchJson('/api/pov/generate-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sceneInput, lens, lighting })
      });
    } catch (e) {
      const bundle = await loadCloudBundle();
      const lock = (bundle && bundle.pov && bundle.pov.characterLock) || 'adult Ayukawa Madoka, 18+, deep blue-black long hair, vivid green eyes';
      const neg = (bundle && bundle.pov && bundle.pov.commonNegativePrompt) || 'low quality, blurry, bad anatomy';
      return {
        success: true,
        prompt: `${lock}, couple POV, ${sceneInput || 'romantic date moment'}, ${lens || '50mm portrait lens'}, ${lighting || 'soft golden hour light'}, cinematic candid photography, 9:16`,
        negativePrompt: neg
      };
    }
  },
  importPovPhoto: async (payload) => {
    try {
      if (window.madokaAPI && window.madokaAPI.importPovPhoto) return await window.madokaAPI.importPovPhoto(payload);
      return await apiFetchJson('/api/pov/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      return { success: true };
    }
  },
  // ⏰ 隨身日夜生活助理與 💞 情侶心理療癒/撒嬌模式 API (支援 Wi-Fi 同步 + 雲端/離線獨立運作)
  getAssistantState: async () => {
    try {
      if (window.madokaAPI && window.madokaAPI.getAssistantState) return await window.madokaAPI.getAssistantState();
      const data = await apiFetchJson('/api/assistant/state');
      saveOfflineAssistantState(data);
      return data;
    } catch (e) {
      return getOfflineAssistantState();
    }
  },
  addTodo: async (payload) => {
    try {
      if (window.madokaAPI && window.madokaAPI.addTodo) return await window.madokaAPI.addTodo(payload);
      const data = await apiFetchJson('/api/assistant/todo/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      const rawTitle = payload.title || '待辦事項';
      const effTime = payload.reminderTime || payload.time || extractTimeFromText(rawTitle) || '';
      const cat = payload.category || inferTodoCategory(rawTitle);
      const todo = {
        id: 'todo_' + Date.now(),
        title: rawTitle,
        category: cat,
        time: effTime,
        reminderTime: effTime,
        completed: false,
        sceneImage: getTodoSceneImage(cat)
      };
      st.todos.unshift(todo);
      saveOfflineAssistantState(st);
      const name = getEffectiveUserName();
      return {
        success: true,
        todo,
        state: st,
        replyJa: `了解よ、${name}！「${todo.title}」をスケジュール帳にメモしておいたわ📝`,
        replyZh: `收到囉，${name}！已經幫你把「${todo.title}」記在行程手冊裡了📝`,
        ttsText: `了解よ、${name}！「${todo.title}」をメモしておいたわ。`
      };
    }
  },
  toggleTodo: async (todoId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.toggleTodo) return await window.madokaAPI.toggleTodo(todoId);
      const data = await apiFetchJson('/api/assistant/todo/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ todoId })
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      const item = st.todos.find(t => t.id === todoId);
      let justCompleted = false;
      if (item) {
        item.completed = !item.completed;
        justCompleted = item.completed;
      }
      saveOfflineAssistantState(st);
      let mem = getOfflineMemoryState();
      if (justCompleted) {
        mem.affectionScore = (mem.affectionScore || 320) + 8;
        mem = saveOfflineMemoryState(mem);
      }
      const name = getEffectiveUserName();
      const ja = justCompleted ? `さすが${name}！「${item ? item.title : ''}」を完了したわね。よく頑張りました、ご褒美にぎゅってしてあげる💖` : '';
      const zh = justCompleted ? `不愧是${name}！完成了「${item ? item.title : ''}」呢。太努力了，獎勵你一個大大的擁抱💖` : '';
      return {
        success: true,
        todo: item,
        justCompleted,
        replyJa: ja,
        replyZh: zh,
        praiseReply: justCompleted ? `${ja}\n（${zh}）` : '',
        voice: justCompleted ? { category: '日常', filename: '回來了(高興).mp3', audioUrl: 'assets/audio/%E6%97%A5%E5%B8%B8/%E5%9B%9E%E4%BE%86%E4%BA%86(%E9%AB%98%E8%88%88).mp3' } : null,
        state: st,
        memory: mem
      };
    }
  },
  deleteTodo: async (todoId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.deleteTodo) return await window.madokaAPI.deleteTodo(todoId);
      const data = await apiFetchJson('/api/assistant/todo/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ todoId })
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      st.todos = st.todos.filter(t => t.id !== todoId);
      saveOfflineAssistantState(st);
      return { success: true, state: st };
    }
  },
  addAlarm: async (payload) => {
    try {
      if (window.madokaAPI && window.madokaAPI.addAlarm) return await window.madokaAPI.addAlarm(payload);
      const data = await apiFetchJson('/api/assistant/alarm/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      const alarm = {
        id: 'alarm_' + Date.now(),
        time: payload.time || '07:30',
        label: payload.label || '☀️ 早安晨曦喚醒',
        mode: payload.mode || 'sweet',
        enabled: true,
        sceneImage: 'assets/pov_photos/pov_13_morning_wakeup.jpg',
        lastTriggeredDate: ''
      };
      st.alarms.push(alarm);
      saveOfflineAssistantState(st);
      return {
        success: true,
        alarm,
        state: st,
        replyJa: `わかったわ、リンシ！${alarm.time} に目覚ましをセットしておいたわよ⏰`,
        replyZh: `收到囉，リンシ！已經幫你設定好 ${alarm.time} 的喚醒鬧鐘了⏰`,
        ttsText: `わかったわ、リンシ！${alarm.time} に目覚ましをセットしておいたわよ。`
      };
    }
  },
  toggleAlarm: async (alarmId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.toggleAlarm) return await window.madokaAPI.toggleAlarm(alarmId);
      const data = await apiFetchJson('/api/assistant/alarm/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alarmId })
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      const a = st.alarms.find(x => x.id === alarmId);
      if (a) a.enabled = !a.enabled;
      saveOfflineAssistantState(st);
      return { success: true, alarm: a, state: st };
    }
  },
  deleteAlarm: async (alarmId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.deleteAlarm) return await window.madokaAPI.deleteAlarm(alarmId);
      const data = await apiFetchJson('/api/assistant/alarm/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alarmId })
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      st.alarms = st.alarms.filter(x => x.id !== alarmId);
      saveOfflineAssistantState(st);
      return { success: true, state: st };
    }
  },
  triggerAlarm: async (alarmId, mode) => {
    try {
      if (window.madokaAPI && window.madokaAPI.triggerAlarm) return await window.madokaAPI.triggerAlarm(alarmId, mode);
      return await apiFetchJson('/api/assistant/alarm/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alarmId, mode })
      });
    } catch (e) {
      const st = getOfflineAssistantState();
      const alarm = st.alarms.find(x => x.id === alarmId) || { time: '07:30', label: '☀️ 早安晨曦喚醒', mode: mode || 'sweet' };
      return buildOfflineWakeupPayload(alarm);
    }
  },
  setCoupleMode: async (modeId) => {
    try {
      if (window.madokaAPI && window.madokaAPI.setCoupleMode) return await window.madokaAPI.setCoupleMode(modeId);
      const data = await apiFetchJson('/api/assistant/couple-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modeId })
      });
      if (data && data.state) saveOfflineAssistantState(data.state);
      return data;
    } catch (e) {
      const st = getOfflineAssistantState();
      const target = OFFLINE_COUPLE_MODES.find(m => m.id === modeId) || OFFLINE_COUPLE_MODES[0];
      st.coupleMode = target.id;
      st.currentModeInfo = target;
      saveOfflineAssistantState(st);
      return {
        success: true,
        mode: target,
        replyJa: target.quoteJa,
        replyZh: target.quoteZh,
        reply: target.introReply,
        ttsText: target.quoteJa,
        voice: { category: target.voiceCategory, filename: target.voiceFile, audioUrl: `assets/audio/${encodeURIComponent(target.voiceCategory)}/${encodeURIComponent(target.voiceFile)}` },
        sceneImage: target.sceneImage,
        costumeId: target.costumeId,
        state: st
      };
    }
  },
  triggerMoodCare: async (moodKey) => {
    try {
      if (window.madokaAPI && window.madokaAPI.triggerMoodCare) return await window.madokaAPI.triggerMoodCare(moodKey);
      return await apiFetchJson('/api/assistant/mood-care', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moodKey })
      });
    } catch (e) {
      const item = OFFLINE_MOOD_POOL[moodKey] || OFFLINE_MOOD_POOL.tired;
      const lines = (item.reply || '').split('\n');
      const ja = lines[0] || item.reply;
      const zh = (lines[1] || '').replace(/^[（(]|[）)]$/g, '');
      return {
        success: true,
        moodKey,
        label: item.label,
        replyJa: ja,
        replyZh: zh,
        reply: item.reply,
        ttsText: ja,
        costumeId: item.costumeId,
        sceneImage: item.sceneImage,
        voice: { category: item.voiceCategory, filename: item.voiceFile, audioUrl: `assets/audio/${encodeURIComponent(item.voiceCategory)}/${encodeURIComponent(item.voiceFile)}` }
      };
    }
  }
};

let currentConfig = {
  userName: 'リンシ',
  voiceMode: 'authentic', // 'authentic' | 'minimax' | 'mute'
  volume: 0.8,
  bgmVolume: 0.45,
  autoTimeCostume: true
};
let chatHistory = [];
let audioContext = null;
let currentVoiceAudio = null;
let currentBgmAudio = null;
let lipSyncInterval = null;

// 💖 永久記憶與 📸 情侶 POV 狀態
let memoryState = null;
let povData = { photos: [], promptCards: [], characterLock: '', commonNegativePrompt: '' };
let currentBubblePhoto = null;
let currentLightboxPhoto = null;
let lastGeneratedPixAI = null;

// 🎷 薩克斯風 5 張插圖動態吹奏演出狀態
const SAX_PERFORMANCE_FRAMES = [
  'assets/costumes/sax_play_2.webp', // 1. 夕陽窗邊水手服・閉眼含吹嘴深情吹奏
  'assets/costumes/sax_play_3.webp', // 2. 音樂室譜架旁・閉眼含吹嘴投入吹奏
  'assets/costumes/sax_play_4.webp', // 3. 夕陽窗邊特寫・閉眼換氣沉醉餘韻
  'assets/costumes/sax_play_5.webp', // 4. 陽光音樂室・閉眼雙手握薩克斯風感受旋律
  'assets/costumes/sax_play_1.webp'  // 5. 黃昏窗邊・溫柔凝視微笑持薩克斯風
];
let saxPerformanceInterval = null;
let saxNoteEffectInterval = null;
let isSaxPerforming = false;
let currentSaxFrameIdx = 0;
let activeSaxBuffer = 'idle'; // 'idle' (imgIdle) | 'half' (imgTalkHalf)

// 預載入 5 張薩克斯風吹奏插圖（改為點選吹奏時按需預載，不阻塞首屏）
let _saxFramesPreloaded = false;
function preloadSaxFramesIfNeeded() {
  if (_saxFramesPreloaded) return;
  _saxFramesPreloaded = true;
  SAX_PERFORMANCE_FRAMES.forEach(src => {
    const preloadImg = new Image();
    preloadImg.src = src;
  });
}

// 音樂留聲機狀態
let audioLibrary = { bgm: [], ost: [] };
let currentMusicTab = 'bgm';
let currentTrackList = [];
let currentTrackIndex = 0;
let playbackMode = 'loop'; // 'loop' | 'single' | 'shuffle'
let isMusicPlaying = false;

// ⏰ 隨身助理與 💞 戀人模式狀態
let assistantState = null;
let currentVariantIdxMap = {};
let snoozeUntilTime = '';
let lastTriggeredAlarmMinute = '';
let notifiedTodoKeys = new Set();

// DOM 元素
const speechBubble = document.getElementById('speech-bubble');
const bubbleText = document.getElementById('bubble-text');
const speakingIndicator = document.getElementById('speaking-indicator');
const costumeTagBadge = document.getElementById('current-costume-tag');
const coupleModeBadge = document.getElementById('couple-mode-badge');
const affectionBadge = document.getElementById('affection-badge');
const bubblePhotoCard = document.getElementById('bubble-photo-card');
const bubblePhotoImg = document.getElementById('bubble-photo-img');
const bubblePhotoTitle = document.getElementById('bubble-photo-title');
const btnBubbleZoom = document.getElementById('btn-bubble-zoom');
const btnBubblePrompt = document.getElementById('btn-bubble-prompt');
const btnBubbleClosePhoto = document.getElementById('btn-bubble-close-photo');
const btnQuickSelfie = document.getElementById('btn-quick-selfie');

const imgIdle = document.getElementById('img-idle');
const imgTalkHalf = document.getElementById('img-talk-half');
const imgTalkOpen = document.getElementById('img-talk-open');
const imgBlink = document.getElementById('img-blink');
const characterAvatar = document.getElementById('character-avatar');
const effectContainer = document.getElementById('effect-container');
const userInput = document.getElementById('user-input');
const btnSend = document.getElementById('btn-send');

// 視窗控制
const btnAssistant = document.getElementById('btn-assistant');
const btnMemory = document.getElementById('btn-memory');
const btnPov = document.getElementById('btn-pov');
const btnMusic = document.getElementById('btn-music');
const btnSettings = document.getElementById('btn-settings');
const btnWardrobe = document.getElementById('btn-wardrobe');
const btnMinimize = document.getElementById('btn-minimize');
const btnClose = document.getElementById('btn-close');

// Modal 對話框
const assistantModal = document.getElementById('assistant-modal');
const btnCloseAssistant = document.getElementById('btn-close-assistant');
const wakeupOverlay = document.getElementById('wakeup-alarm-overlay');
const memoryModal = document.getElementById('memory-modal');
const btnCloseMemory = document.getElementById('btn-close-memory');
const povModal = document.getElementById('pov-modal');
const btnClosePov = document.getElementById('btn-close-pov');
const photoLightbox = document.getElementById('photo-lightbox');
const btnCloseLightbox = document.getElementById('btn-close-lightbox');

const settingsModal = document.getElementById('settings-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnSaveSettings = document.getElementById('btn-save-settings');

const wardrobeModal = document.getElementById('wardrobe-modal');
const btnCloseWardrobe = document.getElementById('btn-close-wardrobe');
const costumeGrid = document.getElementById('costume-grid');
const cfgAutoTimeCostume = document.getElementById('cfg-auto-time-costume');
const btnRandomCostume = document.getElementById('btn-random-costume');
const btnCycleVariant = document.getElementById('btn-cycle-variant');

const musicModal = document.getElementById('music-modal');
const btnCloseMusic = document.getElementById('btn-close-music');
const vinylDisc = document.getElementById('vinyl-disc');
const musicNowTitle = document.getElementById('music-now-title');
const musicNowSubtitle = document.getElementById('music-now-subtitle');
const btnMusicPrev = document.getElementById('btn-music-prev');
const btnMusicPlay = document.getElementById('btn-music-play');
const btnMusicNext = document.getElementById('btn-music-next');
const btnMusicMode = document.getElementById('btn-music-mode');
const musicVol = document.getElementById('music-vol');
const musicVolVal = document.getElementById('music-vol-val');
const musicTrackList = document.getElementById('music-track-list');

// 設定欄位
const cfgUserName = document.getElementById('cfg-user-name');
const cfgVoiceMode = document.getElementById('cfg-voice-mode');
const cfgGeminiKey = document.getElementById('cfg-gemini-key');
const cfgMinimaxKey = document.getElementById('cfg-minimax-key');
const cfgMinimaxVoice = document.getElementById('cfg-minimax-voice');
const cfgLang = document.getElementById('cfg-lang');
const cfgVol = document.getElementById('cfg-vol');
const volValue = document.getElementById('vol-value');
const cfgBgmVol = document.getElementById('cfg-bgm-vol');
const bgmVolValue = document.getElementById('bgm-vol-value');
const cfgBedtimeReminder = document.getElementById('cfg-bedtime-reminder');

// 初始化
let _deferredModulesLoaded = false;
let _wardrobeRendered = false;
let _musicRendered = false;
let _povRendered = false;
let _memoryRendered = false;
let _assistantRendered = false;

async function ensureAudioLibraryLoaded() {
  if (audioLibrary && ((audioLibrary.bgm && audioLibrary.bgm.length > 0) || (audioLibrary.ost && audioLibrary.ost.length > 0))) {
    return audioLibrary;
  }
  try {
    audioLibrary = await apiBridge.getAudioLibrary();
  } catch (err) {
    console.warn('載入音訊曲庫失敗:', err);
  }
  return audioLibrary;
}

async function ensurePovDataLoaded() {
  if (povData && Array.isArray(povData.photos) && povData.photos.length > 0) {
    return povData;
  }
  try {
    povData = await apiBridge.getPovData();
  } catch (err) {
    console.warn('載入情侶 POV 相簿與 PixAI 資料失敗:', err);
  }
  return povData;
}

async function runDeferredStartupModules() {
  if (_deferredModulesLoaded) return;
  _deferredModulesLoaded = true;

  try {
    const loadedCostumes = await apiBridge.loadCostumes();
    if (loadedCostumes && loadedCostumes.length > 0) {
      // costumes.json 沒有內嵌的自然霧面四張與眨眼圖，合併時保留 DEFAULT 的眨眼造型，避免眨眼被覆蓋掉
      COSTUMES = loadedCostumes
        .filter(c => c && c.id !== 'lean_desk')
        .map(c => {
          const def = DEFAULT_COSTUMES.find(d => d.id === c.id);
          if (def && (def.imageBlink || def.videoIdle)) {
            return { ...c, image: def.image, imageIdle: def.imageIdle, imageTalkHalf: def.imageTalkHalf, imageTalkOpen: def.imageTalkOpen, imageBlink: def.imageBlink, videoIdle: def.videoIdle, videoSound: def.videoSound, variants: def.variants };
          }
          return c;
        });
      DEFAULT_COSTUMES.forEach(def => { if (!COSTUMES.some(c => c.id === def.id)) COSTUMES.unshift(def); });
      if (_wardrobeRendered) setupWardrobeUI();
    }
  } catch (e) {
    console.warn('背景更新造型清單失敗:', e);
  }

  try {
    memoryState = await apiBridge.getMemoryState();
    if (memoryState && Array.isArray(memoryState.conversationLog) && memoryState.conversationLog.length > 0) {
      chatHistory = memoryState.conversationLog.slice(-10).map(item => ({
        role: item.role === 'user' ? 'user' : 'assistant',
        content: item.content
      }));
    }
  } catch (err) {
    console.warn('載入永久記憶狀態失敗:', err);
  }

  try {
    assistantState = await apiBridge.getAssistantState();
  } catch (err) {
    console.warn('載入隨身助理與戀人狀態失敗:', err);
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  // 1. 優先同步讀取本機設定與預設造型，立刻呈現首屏角色與對話框
  try {
    currentConfig = await apiBridge.loadConfig();
    applyConfigToUI(currentConfig, { skipCostume: true });
  } catch (err) {
    console.error('載入設定失敗:', err);
  }

  // 2. 僅執行一次時段／當前造型套用，確保首次必定載入目標服裝的 idle 圖片
  let initialCostumeId = currentConfig.currentCostume || 'uniform';
  if (initialCostumeId === 'lean_desk') initialCostumeId = 'uniform';
  let isAutoTimeInit = false;
  if (currentConfig.autoTimeCostume !== false) {
    const scheduled = getScheduledCostumeSlot(new Date());
    if (scheduled.slot !== currentConfig.lastAutoCostumeSlot || !currentConfig.currentCostume || currentConfig.currentCostume === 'lean_desk') {
      initialCostumeId = scheduled.costumeId;
      currentConfig.lastAutoCostumeSlot = scheduled.slot;
      isAutoTimeInit = true;
    }
  }
  applyCostume(initialCostumeId, false, { isAutoTime: isAutoTimeInit });

  // 3. 綁定核心互動事件（非首屏彈窗內容延遲至開啟時才渲染 DOM）
  const updateVnClock = () => {
    const clockEl = document.getElementById('vn-clock');
    if (!clockEl) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockEl.textContent = `${hh}:${mm}`;
    clockEl.setAttribute('datetime', `${hh}:${mm}`);
  };
  updateVnClock();
  setInterval(updateVnClock, 15000);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    }
  });
  setupEventListeners();
  setupMemoryAndPovListeners();
  setupAssistantAndCareListeners();
  setupIdleGreetings();
  if (typeof initV22Features === 'function') initV22Features();

  // 4. 非關鍵模組延後至首屏繪製完成後背景載入
  const scheduleIdle = window.requestIdleCallback
    ? (fn) => window.requestIdleCallback(fn, { timeout: 600 })
    : (fn) => setTimeout(fn, 120);
  scheduleIdle(() => {
    runDeferredStartupModules();
  });
});

function applyConfigToUI(cfg, options = {}) {
  cfgUserName.value = cfg.userName || 'リンシ';
  if (cfgVoiceMode) cfgVoiceMode.value = cfg.voiceMode || 'authentic';
  cfgGeminiKey.value = cfg.geminiApiKey || '';
  cfgMinimaxKey.value = cfg.minimaxApiKey || '';
  cfgMinimaxVoice.value = cfg.minimaxVoiceId || '';
  cfgLang.value = cfg.languageMode || 'ja-with-zh';
  cfgVol.value = cfg.volume !== undefined ? cfg.volume : 0.8;
  volValue.textContent = `${Math.round(cfgVol.value * 100)}%`;

  if (cfgBgmVol) {
    cfgBgmVol.value = cfg.bgmVolume !== undefined ? cfg.bgmVolume : 0.45;
    bgmVolValue.textContent = `${Math.round(cfgBgmVol.value * 100)}%`;
  }
  if (musicVol) {
    musicVol.value = cfg.bgmVolume !== undefined ? cfg.bgmVolume : 0.45;
    musicVolVal.textContent = `${Math.round(musicVol.value * 100)}%`;
  }

  if (cfg.autoTimeCostume !== undefined) {
    cfgAutoTimeCostume.checked = cfg.autoTimeCostume;
  }
  if (cfgBedtimeReminder && cfg.bedtimeReminder !== undefined) {
    cfgBedtimeReminder.checked = cfg.bedtimeReminder;
  }
  if (typeof syncV22SettingsToUI === 'function') syncV22SettingsToUI();

  // 套用造型（啟動時由 DOMContentLoaded 統一決定，避免重複載入兩套圖）
  if (!options.skipCostume) {
    applyCostume(cfg.currentCostume || 'uniform', false);
  }

  const name = cfg.userName || 'リンシ';
  bubbleText.innerHTML = `${name}、今日もお疲れ様。私がそばにいるから、無理しないでね。<br><span class="sub-zh">（${name}、今天也辛苦了。有我在身邊，別太勉強自己喔。）</span>`;
}

function setupEventListeners() {
  btnMinimize.addEventListener('click', () => apiBridge.minimizeWindow());
  btnClose.addEventListener('click', () => apiBridge.closeWindow());

  // 開啟設定與衣櫃與音樂留聲機（延遲渲染 DOM，按需初始化）
  btnSettings.addEventListener('click', () => settingsModal.classList.remove('hidden'));
  btnCloseModal.addEventListener('click', () => settingsModal.classList.add('hidden'));

  btnWardrobe.addEventListener('click', () => {
    if (!_wardrobeRendered) {
      setupWardrobeUI();
      _wardrobeRendered = true;
    }
    wardrobeModal.classList.remove('hidden');
  });
  btnCloseWardrobe.addEventListener('click', () => wardrobeModal.classList.add('hidden'));

  btnMusic.addEventListener('click', async () => {
    musicModal.classList.remove('hidden');
    if (!_musicRendered) {
      await ensureAudioLibraryLoaded();
      setupMusicJukeboxUI();
      _musicRendered = true;
    }
  });
  btnCloseMusic.addEventListener('click', () => musicModal.classList.add('hidden'));

  // 時段自動換裝開關
  cfgAutoTimeCostume.addEventListener('change', (e) => {
    currentConfig.autoTimeCostume = e.target.checked;
    apiBridge.saveConfig({ autoTimeCostume: e.target.checked });
    if (e.target.checked) checkTimeBasedCostume(true, true);
  });

  cfgVol.addEventListener('input', (e) => {
    volValue.textContent = `${Math.round(e.target.value * 100)}%`;
  });

  if (cfgBgmVol) {
    cfgBgmVol.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      bgmVolValue.textContent = `${Math.round(v * 100)}%`;
      if (musicVol) {
        musicVol.value = v;
        musicVolVal.textContent = `${Math.round(v * 100)}%`;
      }
      setBgmVolume(v);
    });
  }

  btnSaveSettings.addEventListener('click', async () => {
    const updated = {
      userName: cfgUserName.value.trim() || 'リンシ',
      voiceMode: cfgVoiceMode ? cfgVoiceMode.value : 'authentic',
      geminiApiKey: cfgGeminiKey.value.replace(/\s+/g, ''),
      minimaxApiKey: cfgMinimaxKey.value.replace(/\s+/g, ''),
      minimaxVoiceId: cfgMinimaxVoice.value.trim(),
      languageMode: cfgLang.value,
      volume: parseFloat(cfgVol.value),
      bgmVolume: cfgBgmVol ? parseFloat(cfgBgmVol.value) : 0.45,
      bedtimeReminder: cfgBedtimeReminder ? cfgBedtimeReminder.checked : true
    };

    const res = await apiBridge.saveConfig(updated);
    if (res.success) {
      if (typeof saveV22SettingsFromUI === 'function') saveV22SettingsFromUI();
      currentConfig = res.config;
      settingsModal.classList.add('hidden');
      showSpeech(`${currentConfig.userName}、設定が完了したわよ！\n（${currentConfig.userName}、設定已經更新好囉！）`);
    } else {
      alert('儲存失敗：' + res.error);
    }
  });

  btnSend.addEventListener('click', handleUserSend);
  userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleUserSend();
  });
  userInput.addEventListener('input', () => { setMadokaState(userInput.value.trim() ? 'listening' : 'idle'); });

  // 心動快捷動作列 (Bento, Curry, Confess, Sleep, Selfie, Comfort, Sax, Poke)
  document.querySelectorAll('.action-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-action');
      handleQuickAction(act);
    });
  });

  // 點擊立繪反應
  characterAvatar.addEventListener('click', handleCharacterPoke);

  // 音樂控制面板事件
  setupMusicControls();
}

// 圖片預載入快取與防競態／防閃爍控制
let costumeLoadToken = 0;
let mouthFramesReadyToken = 0;
const loadedImageUrlSet = new Set();

function preloadImageSafe(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(false);
    if (loadedImageUrlSet.has(src)) return resolve(true);
    const img = new Image();
    img.onload = () => {
      const finish = () => {
        loadedImageUrlSet.add(src);
        resolve(true);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

// 精準計算當前分鐘所屬排程時段（完全對齊 costumes.json 時段設定）
function getScheduledCostumeSlot(now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins >= 420 && mins < 690) {
    return { slot: 'morning_uniform', costumeId: 'uniform' };   // 07:00 - 11:30
  } else if (mins >= 690 && mins < 840) {
    return { slot: 'cafe', costumeId: 'cafe' };                 // 11:30 - 14:00
  } else if (mins >= 840 && mins < 990) {
    return { slot: 'afternoon_uniform', costumeId: 'uniform' }; // 14:00 - 16:30
  } else if (mins >= 990 && mins < 1110) {
    return { slot: 'casual', costumeId: 'casual' };             // 16:30 - 18:30
  } else if (mins >= 1110 && mins < 1260) {
    return { slot: 'date', costumeId: 'date' };                 // 18:30 - 21:00
  } else if (mins >= 1260 && mins < 1320) {
    return { slot: 'bath', costumeId: 'bath' };                 // 21:00 - 22:00
  } else if (mins >= 1320 && mins < 1410) {
    return { slot: 'night', costumeId: 'night' };               // 22:00 - 23:30
  }
  return { slot: 'home', costumeId: 'home' };                   // 23:30 - 07:00
}

// 渲染造型衣櫃列表 (22 大情境與同系列款式輪播)
function setupWardrobeUI() {
  costumeGrid.innerHTML = '';
  COSTUMES.forEach(c => {
    const card = document.createElement('div');
    card.className = `costume-card ${currentConfig.currentCostume === c.id ? 'active' : ''}`;
    card.dataset.id = c.id;
    const varCount = (c.variants && c.variants.length > 1) ? ` <span style="color:#ff85a2;font-size:10px;">(${c.variants.length}款)</span>` : '';
    const thumbSrc = c.imageIdle || c.image;
    card.innerHTML = `
      <img class="costume-thumb" src="${thumbSrc}" alt="${escapeHtml(c.name)}" loading="lazy" decoding="async">
      <div class="costume-info">
        <span class="costume-title">${c.name}${varCount}</span>
        <span class="costume-hint">推薦：${c.timeHint || '全天適用'}</span>
      </div>
      <span class="costume-badge">${c.tag}</span>
    `;
    card.addEventListener('click', () => {
      applyCostume(c.id, true, { isManual: true });
      wardrobeModal.classList.add('hidden');
    });
    costumeGrid.appendChild(card);
  });

  if (btnRandomCostume) {
    btnRandomCostume.onclick = () => {
      const others = COSTUMES.filter(c => c.id !== currentConfig.currentCostume);
      const pick = others[Math.floor(Math.random() * others.length)] || COSTUMES[0];
      applyCostume(pick.id, true, { isManual: true });
      wardrobeModal.classList.add('hidden');
    };
  }
  if (btnCycleVariant) {
    btnCycleVariant.onclick = () => {
      cycleCurrentCostumeVariant();
      wardrobeModal.classList.add('hidden');
    };
  }
  if (costumeTagBadge) {
    costumeTagBadge.style.cursor = 'pointer';
    costumeTagBadge.onclick = () => cycleCurrentCostumeVariant();
  }
}

function cycleCurrentCostumeVariant() {
  const costume = COSTUMES.find(c => c.id === currentConfig.currentCostume) || COSTUMES[0];
  const variants = (costume.variants && costume.variants.length > 0) ? costume.variants : [costume.imageIdle || costume.image];
  if (variants.length <= 1) {
    // 若當前造型僅 1 張，隨機切換到另一套新造型
    const others = COSTUMES.filter(c => c.id !== costume.id);
    const pick = others[Math.floor(Math.random() * others.length)] || COSTUMES[0];
    applyCostume(pick.id, true, { isManual: true });
    return;
  }
  const curIdx = currentVariantIdxMap[costume.id] || 0;
  const nextIdx = (curIdx + 1) % variants.length;
  currentVariantIdxMap[costume.id] = nextIdx;
  const nextSrc = variants[nextIdx];

  const myToken = ++costumeLoadToken;
  const applyVariantSrc = () => {
    if (myToken !== costumeLoadToken) return;
    characterAvatar.classList.add('outfit-changing');
    imgIdle.src = nextSrc;
    if (imgTalkHalf) imgTalkHalf.src = nextSrc;
    if (imgTalkOpen) imgTalkOpen.src = nextSrc;
    mouthFramesReadyToken = myToken;
    setMouthState('idle');
    setTimeout(() => characterAvatar.classList.remove('outfit-changing'), 280);
  };

  if (loadedImageUrlSet.has(nextSrc)) {
    applyVariantSrc();
  } else {
    preloadImageSafe(nextSrc).then((ok) => {
      if (ok && myToken === costumeLoadToken) applyVariantSrc();
    });
  }

  const rect = characterAvatar.getBoundingClientRect();
  createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['✨', '👗', '💖']);
  showSpeech(`ふふっ、同じ「${costume.name}」シリーズの別カット（${nextIdx + 1}/${variants.length}）よ。こっちの雰囲気も好き？\n（呵呵，這是同系列「${costume.name}」的另一張插圖款式（${nextIdx + 1}/${variants.length}）喔。你也喜歡這個氛圍嗎？）`);
}

function updateWardrobeActiveState() {
  document.querySelectorAll('.costume-card').forEach(card => {
    if (card.dataset.id === currentConfig.currentCostume) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });
}

// 口型狀態控制：'idle' | 'half' | 'open'（僅在當套服裝的口型圖已完全載入解碼時才切換，徹底消除舊衣與新衣交錯閃爍）
function setMouthState(state) {
  if (typeof imgBlink !== 'undefined' && imgBlink) {
    imgBlink.classList.add('hidden');
    imgBlink.classList.remove('active');
  }
  const mouthReady = (mouthFramesReadyToken === costumeLoadToken);
  const canShowOpen = mouthReady && imgTalkOpen && imgTalkOpen.getAttribute('src') && imgTalkOpen.complete && imgTalkOpen.naturalWidth > 0;
  const canShowHalf = mouthReady && imgTalkHalf && imgTalkHalf.getAttribute('src') && imgTalkHalf.complete && imgTalkHalf.naturalWidth > 0;

  if (state === 'open' && canShowOpen) {
    imgIdle.classList.add('hidden');
    imgIdle.classList.remove('active');
    if (imgTalkHalf) {
      imgTalkHalf.classList.add('hidden');
      imgTalkHalf.classList.remove('active');
    }
    imgTalkOpen.classList.remove('hidden');
    imgTalkOpen.classList.add('active');
  } else if ((state === 'half' || state === 'open') && canShowHalf) {
    imgIdle.classList.add('hidden');
    imgIdle.classList.remove('active');
    if (imgTalkOpen) {
      imgTalkOpen.classList.add('hidden');
      imgTalkOpen.classList.remove('active');
    }
    imgTalkHalf.classList.remove('hidden');
    imgTalkHalf.classList.add('active');
  } else {
    // idle (閉嘴) 或新服裝口型幀尚未解碼完成時，穩固顯示靜態主圖不閃爍
    if (imgTalkHalf) {
      imgTalkHalf.classList.add('hidden');
      imgTalkHalf.classList.remove('active');
    }
    if (imgTalkOpen) {
      imgTalkOpen.classList.add('hidden');
      imgTalkOpen.classList.remove('active');
    }
    imgIdle.classList.remove('hidden');
    imgIdle.classList.add('active');
  }
}

// v2 輕量「活生生」版：狀態機（打字→思考→說話→開心）
let madokaHappyTimer = null;

function setMadokaState(state) {
  if (typeof characterAvatar === 'undefined' || !characterAvatar) return;
  characterAvatar.classList.remove(
    'state-listening', 'state-thinking', 'state-speaking', 'state-happy',
    'look-left', 'look-right', 'look-down'
  );
  if (state && state !== 'idle') characterAvatar.classList.add('state-' + state);
}

function setMadokaHappy(ms) {
  setMadokaState('happy');
  if (madokaHappyTimer) clearTimeout(madokaHappyTimer);
  madokaHappyTimer = setTimeout(function () { setMadokaState('idle'); }, ms || 1400);
}

// v3 眨眼：秘書 OL 自然霧面版，待機時每 3-6 秒隨機眨一次，約 120 毫秒
let madokaBlinkTimer = null;
function scheduleMadokaBlink() {
  if (madokaBlinkTimer) clearTimeout(madokaBlinkTimer);
  madokaBlinkTimer = setTimeout(doMadokaBlink, 2000 + Math.random() * 2000);
}
function doMadokaBlink() {
  try {
    const costume = COSTUMES.find(c => c.id === currentConfig.currentCostume);
    const blinkSrc = costume && costume.imageBlink;
    const talking = characterAvatar && characterAvatar.classList.contains('talking');
    if (blinkSrc && imgBlink && !talking) {
      if (imgBlink.getAttribute('src') !== blinkSrc) imgBlink.src = blinkSrc;
      // 眨眼圖直接疊在最上層顯示，不再依賴待機圖層狀態
      imgBlink.classList.remove('hidden');
      imgBlink.classList.add('active');
      setTimeout(function () {
        imgBlink.classList.add('hidden');
        imgBlink.classList.remove('active');
        if (Math.random() < 0.25 && !characterAvatar.classList.contains('talking')) {
          setTimeout(function () {
            imgBlink.classList.remove('hidden');
            imgBlink.classList.add('active');
            setTimeout(function () {
              imgBlink.classList.add('hidden');
              imgBlink.classList.remove('active');
            }, 220);
          }, 240);
        }
      }, 260);
    }
  } catch (e) {}
  scheduleMadokaBlink();
}
scheduleMadokaBlink();

// v4 待機轉頭看向他處：每 4-7 秒隨機看左/看右/低頭一下，停留約 1.4 秒
let madokaLookTimer = null;
function scheduleMadokaLook() {
  if (madokaLookTimer) clearTimeout(madokaLookTimer);
  madokaLookTimer = setTimeout(doMadokaLook, 6000 + Math.random() * 3000);
}
function doMadokaLook() {
  try {
    const busy = characterAvatar && (
      characterAvatar.classList.contains('talking') ||
      characterAvatar.classList.contains('state-listening') ||
      characterAvatar.classList.contains('state-thinking') ||
      characterAvatar.classList.contains('state-speaking') ||
      characterAvatar.classList.contains('state-happy')
    );
    if (characterAvatar && !busy) {
      const looks = ['look-left', 'look-right', 'look-down', 'look-left', 'look-right'];
      const pick = looks[Math.floor(Math.random() * looks.length)];
      characterAvatar.classList.remove('look-left', 'look-right', 'look-down');
      characterAvatar.classList.add(pick);
      setTimeout(function () {
        characterAvatar.classList.remove('look-left', 'look-right', 'look-down');
      }, 1800);
    }
  } catch (e) {}
  scheduleMadokaLook();
}
scheduleMadokaLook();

// 換裝核心函數（先預載解碼再原子替換，避免閃爍並確保立即切換）
function applyCostume(costumeId, playReaction = false, options = {}) {
  stopSaxPerformance(false);
  const safeId = (costumeId === 'lean_desk') ? 'uniform' : costumeId;
  const costume = COSTUMES.find(c => c.id === safeId) || COSTUMES[0];
  currentConfig.currentCostume = costume.id;
  document.body.classList.toggle('costume-work-ol', costume.id === 'work_ol');
  document.body.classList.toggle('costume-video', !!costume.videoIdle);
  document.body.classList.remove('costume-koma');
  (function () {
    var kc = document.getElementById('koma-canvas');
    if (kc) {
      kc.classList.remove('active');
      kc.classList.add('hidden');
    }
    if (window.__komaStage) {
      try { window.__komaStage.dispose(); } catch (e) {}
      window.__komaStage = null;
    }
  })();
  if (costume.id === 'work_ol' && typeof stopAmbientIdle === 'function') stopAmbientIdle();
  const stateVideo = document.getElementById('state-video');
  if (stateVideo) {
    if (costume.videoIdle) {
      if (stateVideo.getAttribute('src') !== costume.videoIdle) stateVideo.src = costume.videoIdle;
      stateVideo.classList.remove('hidden');
      stateVideo.classList.add('active');
      stateVideo.muted = !costume.videoSound;
      stateVideo.play().catch(() => { stateVideo.muted = true; stateVideo.play().catch(() => {}); });
      stateVideo.addEventListener('canplay', () => stateVideo.play().catch(() => {}), { once: true });
    } else {
      stateVideo.pause();
      stateVideo.classList.remove('active');
      stateVideo.classList.add('hidden');
    }
  }
  currentVariantIdxMap[costume.id] = 0;

  // 若為使用者手動選擇或隨機換裝，記錄當前時段避免在下個時段到來前被自動覆寫
  const currentSlot = getScheduledCostumeSlot(new Date()).slot;
  if (!options.isAutoTime) {
    currentConfig.lastAutoCostumeSlot = currentSlot;
  }
  apiBridge.saveConfig({
    currentCostume: costume.id,
    lastAutoCostumeSlot: currentConfig.lastAutoCostumeSlot
  });

  const idleSrc = costume.imageIdle || costume.image;
  const halfSrc = costume.imageTalkHalf || idleSrc;
  const openSrc = costume.imageTalkOpen || idleSrc;

  // 立即更新稱謂標籤與衣櫃高亮
  costumeTagBadge.textContent = costume.tag;
  updateWardrobeActiveState();

  const myToken = ++costumeLoadToken;
  // 立即切回 idle 層，避免說話期間閃現上一套服裝的口型圖
  setMouthState('idle');

  const swapSprites = () => {
    if (myToken !== costumeLoadToken) return;
    characterAvatar.classList.add('outfit-changing');
    imgIdle.src = idleSrc;
    if (costume.imageBlink && imgBlink) {
      imgBlink.src = costume.imageBlink;
      preloadImageSafe(costume.imageBlink);
    }
    setMouthState('idle');
    setTimeout(() => characterAvatar.classList.remove('outfit-changing'), 280);

    if (halfSrc === idleSrc && openSrc === idleSrc) {
      if (imgTalkHalf) imgTalkHalf.src = idleSrc;
      if (imgTalkOpen) imgTalkOpen.src = idleSrc;
      mouthFramesReadyToken = myToken;
      return;
    }

    // 背景同步預載與解碼口型圖，兩張皆完成後才開放口型切換
    Promise.all([preloadImageSafe(halfSrc), preloadImageSafe(openSrc)]).then(([okHalf, okOpen]) => {
      if (myToken !== costumeLoadToken) return;
      if (okHalf && imgTalkHalf) imgTalkHalf.src = halfSrc;
      if (okOpen && imgTalkOpen) imgTalkOpen.src = openSrc;
      mouthFramesReadyToken = myToken;
    });
  };

  if (loadedImageUrlSet.has(idleSrc) || imgIdle.getAttribute('src') === idleSrc) {
    swapSprites();
  } else {
    preloadImageSafe(idleSrc).then(() => {
      if (myToken === costumeLoadToken) {
        swapSprites();
      }
    });
  }

  if (playReaction) {
    if (currentConfig.voiceMode === 'mute') {
      showSpeech(costume.reaction);
      return;
    }

    if (currentConfig.voiceMode === 'authentic') {
      apiBridge.getCostumeVoice(costume.id).then(voice => {
        if (voice && (voice.audioUrl || voice.filename)) {
          showSpeech(voice.fullText);
          const urlToPlay = voice.audioUrl || `assets/audio/${encodeURIComponent(voice.category)}/${encodeURIComponent(voice.filename)}`;
          playAudioWithLipSync(urlToPlay, voice.fallbackUrl);
        } else {
          showSpeech(costume.reaction);
          apiBridge.generateTTS(costume.tts).then(res => {
            if (res && res.audioDataUrl) playAudioWithLipSync(res.audioDataUrl);
          });
        }
      });
    } else {
      showSpeech(costume.reaction);
      apiBridge.generateTTS(costume.tts).then(res => {
        if (res && res.audioDataUrl) playAudioWithLipSync(res.audioDataUrl);
      });
    }
  }
}

// 依照當前時間自動切換造型（分鐘級精準排程，尊重使用者當下手動換裝，直到下個時段到來才自動切換）
function checkTimeBasedCostume(notify = false, force = false) {
  if (currentConfig.autoTimeCostume === false) return;

  const { slot, costumeId } = getScheduledCostumeSlot(new Date());
  const slotChanged = slot !== currentConfig.lastAutoCostumeSlot;

  if (!force && !slotChanged) {
    return;
  }

  currentConfig.lastAutoCostumeSlot = slot;
  if (costumeId !== currentConfig.currentCostume || force) {
    applyCostume(costumeId, notify, { isAutoTime: true });
  } else {
    apiBridge.saveConfig({ lastAutoCostumeSlot: slot });
  }
}

// 處理發送訊息（支援對話指令換裝、情侶 POV 拍照發送、永久記憶與好感度更新）
async function handleUserSend() {
  stopAmbientIdle();
  const text = userInput.value.trim();
  if (!text) return;

  userInput.value = '';
  hideBubblePhoto();
  setMadokaState('thinking');
  showSpeech('考え中……💭\n（思考中……）');

  chatHistory.push({ role: 'user', content: text });
  if (chatHistory.length > 10) chatHistory.shift();

  try {
    const aiRes = await apiBridge.chat(text, chatHistory, (partialText) => {
      showSpeech(partialText);
    });
    let fullReply = (aiRes && aiRes.reply) ? aiRes.reply : '';
    if (!fullReply) {
      fullReply = "ふふっ、リンシ。何か考え事？\n（呵呵、リンシ。在想什麼心事嗎？）";
    }

    // 檢查是否有換裝標籤 [COSTUME:xxx]
    const costumeMatch = fullReply.match(/\[COSTUME:([a-zA-Z0-9_-]+)\]/i);
    if (costumeMatch) {
      const targetCostumeId = costumeMatch[1].toLowerCase();
      applyCostume(targetCostumeId, false);
      fullReply = fullReply.replace(/\[COSTUME:.*?\]/gi, '').trim();
    }

    const ttsLine = (aiRes && aiRes.ttsText) ? aiRes.ttsText : fullReply.split('\n')[0].replace(/\[COSTUME:.*?\]/gi, '').trim();

    chatHistory.push({ role: 'assistant', content: fullReply });
    showSpeech(fullReply);

    // 若 AI 回傳了情侶 POV 自拍照片，顯示拍立得照片卡片並觸發閃光特效
    if (aiRes && aiRes.photo) {
      showBubblePhoto(aiRes.photo);
      const rect = characterAvatar.getBoundingClientRect();
      createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['📸', '💖', '✨', '🥰']);
    } else if (aiRes && aiRes.sceneImage) {
      const actionType = aiRes.assistantAction && aiRes.assistantAction.type;
      const cardTitle = actionType === 'alarm_added'
        ? '⏰ 專屬鬧鐘已設定'
        : actionType === 'todo_added'
        ? `📝 已加入待辦提醒：${(aiRes.assistantAction.todo && aiRes.assistantAction.todo.title) || ''}`
        : '💞 まどか專屬情景插圖';
      showBubblePhoto({
        title: cardTitle,
        imageUrl: aiRes.sceneImage,
        caption: fullReply
      });
    }

    // 若觸發了自然語言助理排程或戀人模式切換，立即刷新助理狀態與待辦事項提醒列表
    if (aiRes && aiRes.assistantAction) {
      if (aiRes.assistantState) {
        assistantState = aiRes.assistantState;
        renderAssistantAllUI();
      } else {
        apiBridge.getAssistantState().then(st => {
          if (st) {
            assistantState = st;
            renderAssistantAllUI();
          }
        }).catch(() => {});
      }
    }

    // 更新好感度與永久記憶狀態
    if (aiRes && aiRes.memory) {
      memoryState = aiRes.memory;
      updateMemoryAndAffectionUI(memoryState);
      if (aiRes.affectionDelta && aiRes.affectionDelta > 0) {
        const rect = characterAvatar.getBoundingClientRect();
        createFloatingEffect(rect.left + rect.width * 0.65, rect.top + rect.height * 0.3, ['💖', '❤️', '✨']);
      }
    } else {
      apiBridge.getMemoryState().then(st => {
        if (st) {
          memoryState = st;
          updateMemoryAndAffectionUI(memoryState);
        }
      }).catch(() => {});
    }

    if (currentConfig.voiceMode !== 'mute') {
      if (aiRes && aiRes.voice && (aiRes.voice.audioUrl || aiRes.voice.filename)) {
        const vUrl = aiRes.voice.audioUrl || `assets/audio/${encodeURIComponent(aiRes.voice.category)}/${encodeURIComponent(aiRes.voice.filename)}`;
        playAudioWithLipSync(vUrl, aiRes.voice.fallbackUrl);
      } else {
        const ttsRes = await apiBridge.generateTTS(ttsLine);
        if (ttsRes && ttsRes.audioDataUrl) {
          playAudioWithLipSync(ttsRes.audioDataUrl);
        }
        if (ttsRes && ttsRes.error && ttsRes.source === 'local_preset') {
          bubbleText.innerHTML += '<br><span style="color:#f8c258; font-size:11px; font-weight:600;">⚠️ MiniMax 帳戶額度不足(1008)，已自動使用本機鶴ひろみ原聲播放</span>';
        }
      }
    } else {
      setMadokaHappy();
    }
  } catch (err) {
    console.error('對話出錯:', err);
    setMadokaState('idle');
    showSpeech('リンシ、ちょっと通信が不安定みたい。でも私はここにいるわよ。\n（リンシ、連線似乎有點不太穩定呢。但我一直都在這裡陪你喔。）');
  }
}

function showSpeech(text) {
  const formatted = text
    .replace(/\n[（\(](.*?)[）\)]/g, '<br><span style="color:#666; font-size:12.5px;">（$1）</span>')
    .replace(/\n/g, '<br>');
  bubbleText.innerHTML = formatted;
  speechBubble.classList.remove('hidden');
}

function showBubblePhoto(photo) {
  if (!photo || !bubblePhotoCard) return;
  const normalized = (typeof normalizePovItem === 'function') ? normalizePovItem(photo) : photo;
  const imgUrl = normalized.imageUrl || normalized.image || '';
  const titleStr = normalized.title || normalized.titleZh || normalized.titleJa || '情侶 POV 自拍';
  currentBubblePhoto = { ...normalized, imageUrl: imgUrl, title: titleStr };
  if (bubblePhotoImg) bubblePhotoImg.src = imgUrl;
  if (bubblePhotoTitle) bubblePhotoTitle.textContent = `📸 ${titleStr}`;
  bubblePhotoCard.classList.remove('hidden');
  speechBubble.classList.add('has-photo');
}

function hideBubblePhoto() {
  if (!bubblePhotoCard) return;
  bubblePhotoCard.classList.add('hidden');
  speechBubble.classList.remove('has-photo');
}


// 音訊路徑安全解析（同時適配 Electron file:// 與 Web http:// 伺服器）
function resolveAudioUrl(categoryOrUrl, filename) {
  if (filename) {
    return safeEncodeAudioPath(`assets/audio/${categoryOrUrl}/${filename}`);
  }
  if (!categoryOrUrl) return '';
  if (typeof categoryOrUrl === 'string') {
    if (categoryOrUrl.startsWith('data:') || categoryOrUrl.startsWith('blob:')) {
      return categoryOrUrl;
    }
    if (categoryOrUrl.startsWith('http:') || categoryOrUrl.startsWith('https:')) {
      return categoryOrUrl;
    }
    if (categoryOrUrl.startsWith('/audio/')) {
      return safeEncodeAudioPath(`assets/audio/${categoryOrUrl.substring('/audio/'.length)}`);
    }
    if (categoryOrUrl.startsWith('assets/audio/')) {
      return safeEncodeAudioPath(categoryOrUrl);
    }
  }
  return safeEncodeAudioPath(categoryOrUrl);
}

// 音訊播放與真實嘴巴開合（Lip-Sync 口パク）同步驅動引擎 (支援持久化音訊通道與音樂自動避讓 Auto-Ducking)
function playAudioWithLipSync(audioUrl, fallbackUrl) {
  stopAmbientIdle();
  const myToken = ++voicePlayToken;
  persistentVoiceAudio.pause();
  currentVoiceAudio = persistentVoiceAudio;
  stopLipSync();

  // BGM 自動降音避讓 (Auto-Ducking)
  duckBgm(true);

  const primaryUrl = resolveAudioUrl(audioUrl);
  persistentVoiceAudio.src = primaryUrl;
  persistentVoiceAudio.volume = currentConfig.volume !== undefined ? currentConfig.volume : 0.8;

  let triedVoiceFallback = false;
  persistentVoiceAudio.onerror = () => {
    if (myToken !== voicePlayToken) return;
    if (!triedVoiceFallback) {
      triedVoiceFallback = true;
      let fb = fallbackUrl ? resolveAudioUrl(fallbackUrl) : '';
      if (!fb && typeof audioUrl === 'string' && !audioUrl.startsWith('data:')) {
        const raw = audioUrl.replace(/^(\/audio\/|assets\/audio\/)/, '');
        fb = safeEncodeAudioPath(`assets/audio/${raw}`);
      }
      if (fb && fb !== primaryUrl) {
        console.warn(`[Voice Audio] Local play failed (${primaryUrl}), trying fallback: ${fb}`);
        persistentVoiceAudio.src = fb;
        persistentVoiceAudio.load();
        persistentVoiceAudio.play().catch(() => {
          if (myToken !== voicePlayToken) return;
          stopLipSync();
          duckBgm(false);
        });
        return;
      }
    }
    stopLipSync();
    duckBgm(false);
  };

  persistentVoiceAudio.onended = () => {
    if (myToken !== voicePlayToken) return;
    stopLipSync();
    duckBgm(false);
    setMadokaHappy();
  };

  // 啟用嘴巴動作與說話指示器
  speakingIndicator.classList.remove('hidden');
  characterAvatar.classList.add('talking');
  setMadokaState('speaking');

  let step = 0;
  const pattern = ['idle', 'half', 'open', 'open', 'half', 'idle', 'half', 'open', 'half'];
  lipSyncInterval = setInterval(() => {
    if (myToken !== voicePlayToken) return;
    setMouthState(pattern[step % pattern.length]);
    step++;
  }, 90);

  persistentVoiceAudio.load();
  persistentVoiceAudio.play().catch(err => {
    if (myToken !== voicePlayToken) return;
    console.warn('音訊播放限制或失敗:', err);
    if (!triedVoiceFallback && fallbackUrl) {
      triedVoiceFallback = true;
      persistentVoiceAudio.src = resolveAudioUrl(fallbackUrl);
      persistentVoiceAudio.load();
      persistentVoiceAudio.play().catch(() => {
        if (myToken !== voicePlayToken) return;
        stopLipSync();
        duckBgm(false);
      });
    } else {
      stopLipSync();
      duckBgm(false);
    }
  });
}

function stopLipSync() {
  if (lipSyncInterval) {
    clearInterval(lipSyncInterval);
    lipSyncInterval = null;
  }
  stopSaxPerformance(true);
  speakingIndicator.classList.add('hidden');
  characterAvatar.classList.remove('talking');
  setMouthState('idle');
}

// -------------------------------------------------------------
// 🎷 5 張插圖動態薩克斯風吹奏演出引擎 (5-Illustration Saxophone Performance Engine)
// -------------------------------------------------------------
function setSaxFrame(frameUrl, immediate = false) {
  if (imgTalkOpen) {
    imgTalkOpen.classList.add('hidden');
    imgTalkOpen.classList.remove('active');
  }
  characterAvatar.classList.remove('talking');
  characterAvatar.classList.add('sax-performing');

  if (immediate || !imgTalkHalf) {
    imgIdle.src = frameUrl;
    imgIdle.classList.remove('hidden');
    imgIdle.classList.add('active');
    if (imgTalkHalf) {
      imgTalkHalf.classList.add('hidden');
      imgTalkHalf.classList.remove('active');
    }
    activeSaxBuffer = 'idle';
    return;
  }

  // 雙緩衝柔和疊化切換 (imgIdle <-> imgTalkHalf)
  if (activeSaxBuffer === 'idle') {
    imgTalkHalf.src = frameUrl;
    imgTalkHalf.classList.remove('hidden');
    imgTalkHalf.classList.add('active');
    imgIdle.classList.add('hidden');
    imgIdle.classList.remove('active');
    activeSaxBuffer = 'half';
  } else {
    imgIdle.src = frameUrl;
    imgIdle.classList.remove('hidden');
    imgIdle.classList.add('active');
    imgTalkHalf.classList.add('hidden');
    imgTalkHalf.classList.remove('active');
    activeSaxBuffer = 'idle';
  }
}

function stopSaxPerformance(restoreCostumeSprites = true) {
  if (saxPerformanceInterval) {
    clearInterval(saxPerformanceInterval);
    saxPerformanceInterval = null;
  }
  if (saxNoteEffectInterval) {
    clearInterval(saxNoteEffectInterval);
    saxNoteEffectInterval = null;
  }
  if (isSaxPerforming) {
    isSaxPerforming = false;
    characterAvatar.classList.remove('sax-performing');
    activeSaxBuffer = 'idle';
    if (restoreCostumeSprites) {
      const costume = COSTUMES.find(c => c.id === currentConfig.currentCostume) || COSTUMES[0];
      const idleSrc = costume.imageIdle || costume.image;
      const halfSrc = costume.imageTalkHalf || idleSrc;
      const openSrc = costume.imageTalkOpen || idleSrc;
      imgIdle.src = idleSrc;
      if (imgTalkHalf) imgTalkHalf.src = halfSrc;
      if (imgTalkOpen) imgTalkOpen.src = openSrc;
      setMouthState('idle');
    }
  }
}

function playSaxophonePerformance(audioUrl, fallbackUrl) {
  const myToken = ++voicePlayToken;
  persistentVoiceAudio.pause();
  currentVoiceAudio = persistentVoiceAudio;
  stopLipSync();
  duckBgm(true);

  preloadSaxFramesIfNeeded();
  isSaxPerforming = true;
  currentSaxFrameIdx = 0;
  // 立即呈現第 1 張吹奏畫面 (夕陽窗邊水手服含吹嘴吹奏 sax_play_2.png)
  setSaxFrame(SAX_PERFORMANCE_FRAMES[currentSaxFrameIdx], true);
  speakingIndicator.classList.remove('hidden');

  // 吹奏期間定時飄出音符與薩克斯風特效
  saxNoteEffectInterval = setInterval(() => {
    if (!isSaxPerforming) return;
    const rect = characterAvatar.getBoundingClientRect();
    const effX = rect.left + rect.width * (0.35 + Math.random() * 0.3);
    const effY = rect.top + rect.height * (0.28 + Math.random() * 0.25);
    createFloatingEffect(effX, effY, ['🎷', '🎵', '🎶', '✨']);
  }, 1600);

  // 每 3.0 秒流暢輪播 5 張薩克斯風吹奏插圖
  saxPerformanceInterval = setInterval(() => {
    if (!isSaxPerforming) return;
    currentSaxFrameIdx = (currentSaxFrameIdx + 1) % SAX_PERFORMANCE_FRAMES.length;
    setSaxFrame(SAX_PERFORMANCE_FRAMES[currentSaxFrameIdx], false);
  }, 3000);

  if (currentConfig.voiceMode === 'mute') {
    // 靜音模式下仍展示 18 秒完整 5 張吹奏畫面輪播
    setTimeout(() => {
      if (myToken === voicePlayToken && isSaxPerforming) {
        stopLipSync();
        duckBgm(false);
      }
    }, 18000);
    return;
  }

  const primaryUrl = resolveAudioUrl(audioUrl);
  persistentVoiceAudio.src = primaryUrl;
  persistentVoiceAudio.volume = currentConfig.volume !== undefined ? currentConfig.volume : 0.8;

  let triedFallback = false;
  persistentVoiceAudio.onerror = () => {
    if (myToken !== voicePlayToken) return;
    const fb = fallbackUrl ? resolveAudioUrl(fallbackUrl) : '';
    if (!triedFallback && fb && fb !== primaryUrl) {
      triedFallback = true;
      persistentVoiceAudio.src = fb;
      persistentVoiceAudio.load();
      persistentVoiceAudio.play().catch(() => {
        if (myToken !== voicePlayToken) return;
        stopLipSync();
        duckBgm(false);
      });
    } else {
      stopLipSync();
      duckBgm(false);
    }
  };

  persistentVoiceAudio.onended = () => {
    if (myToken !== voicePlayToken) return;
    stopLipSync();
    duckBgm(false);
  };

  persistentVoiceAudio.load();
  persistentVoiceAudio.play().catch(err => {
    if (myToken !== voicePlayToken) return;
    console.warn('[Sax Performance] Play error, trying fallback:', err);
    const fb = fallbackUrl ? resolveAudioUrl(fallbackUrl) : '';
    if (!triedFallback && fb && fb !== primaryUrl) {
      triedFallback = true;
      persistentVoiceAudio.src = fb;
      persistentVoiceAudio.load();
      persistentVoiceAudio.play().catch(() => {
        if (myToken !== voicePlayToken) return;
        stopLipSync();
        duckBgm(false);
      });
    }
  });
}

// 點擊立繪或「✨ 戳戳互動」親暱彩蛋反應 (原聲優先，並同步連動對話紀錄與好感度)
async function handleCharacterPoke(e) {
  createFloatingEffect(e ? e.clientX : window.innerWidth / 2, e ? e.clientY : window.innerHeight / 2, ['❤️', '✨', '🎷', '☕', '🎵', '💖']);

  apiBridge.recordActionMemory('poke').then(res => {
    if (res && res.memory) {
      memoryState = res.memory;
      updateMemoryAndAffectionUI(memoryState);
    }
  }).catch(() => {});

  try {
    const voice = await apiBridge.getPokeVoice();
    if (voice && voice.fullText) {
      showSpeech(voice.fullText);
      chatHistory.push({ role: 'user', content: '（✨ 輕輕戳了戳まどか撒嬌互動）' });
      chatHistory.push({ role: 'assistant', content: voice.fullText });
      if (chatHistory.length > 12) chatHistory = chatHistory.slice(-12);

      if (currentConfig.voiceMode !== 'mute' && (voice.audioUrl || voice.filename)) {
        const urlToPlay = voice.audioUrl || `assets/audio/${encodeURIComponent(voice.category)}/${encodeURIComponent(voice.filename)}`;
        playAudioWithLipSync(urlToPlay, voice.fallbackUrl);
      }
      return;
    }
  } catch (err) {
    console.warn('取得原聲觸摸語音失敗，轉用備用台詞:', err);
  }

  const name = getEffectiveUserName();
  const fallbackReply = `${name}……ふふっ、本当に甘えん坊なんだから💖\n（${name}……呵呵、真是個愛撒嬌的傢伙💖）`;
  showSpeech(fallbackReply);
  if (currentConfig.voiceMode !== 'mute') {
    apiBridge.generateTTS(fallbackReply).then(res => {
      if (res && res.audioDataUrl) playAudioWithLipSync(res.audioDataUrl);
    });
  }
}

// 心動快捷動作處理 (完整連動全部 10 顆互動按鈕：assistant, couplecare, bento, curry, confess, sleep, selfie, comfort, sax, poke)
async function handleQuickAction(actionId) {
  const rect = characterAvatar.getBoundingClientRect();
  const effX = rect.left + rect.width / 2;
  const effY = rect.top + rect.height * 0.4;
  const name = getEffectiveUserName();

  const iconMap = {
    assistant: ['⏰', '📝', '✨'],
    couplecare: ['💞', '🫂', '💖', '🥰'],
    couple_care: ['💞', '🫂', '💖', '🥰'],
    bento: ['🍱', '🥢', '✨'],
    curry: ['🍛', '🥄', '✨'],
    confess: ['💌', '💖', '💍'],
    sleep: ['🌙', '⭐', '💤', '🛌'],
    selfie: ['📸', '💖', '✨', '🥰'],
    whatsup: ['❓', '💭', '🌸', '🫂', '✨', '💖'],
    comfort: ['🌸', '🍃', '🫂'],
    sax: ['🎷', '🎵', '🎶', '✨'],
    poke: ['💖', '✨', '🐾', '🥰']
  };
  createFloatingEffect(effX, effY, iconMap[actionId] || ['✨', '💖']);

  // 記錄快捷互動好感度
  apiBridge.recordActionMemory(actionId).then(res => {
    if (res && res.memory) {
      memoryState = res.memory;
      updateMemoryAndAffectionUI(memoryState);
    }
  }).catch(() => {});

  // 1. ⏰ 助理鬧鐘：開啟待辦與鬧鐘面板，同時連動秘書應援對話與語音
  if (actionId === 'assistant') {
    const st = assistantState || getOfflineAssistantState();
    const pendingCount = (st.todos || []).filter(t => !t.completed).length;
    const reply = `さあ、${name}！今の未完了To-Doは ${pendingCount} 件よ📝 スケジュールも目覚ましアラームも、私が隣でバッチリ管理してあげるわね！\n（來吧，${name}！目前還有 ${pendingCount} 項待辦事項喔📝 無論是行程提醒還是晨間喚醒鬧鐘，我都會在身邊幫你完美打理好！）`;
    showSpeech(reply);
    chatHistory.push({ role: 'assistant', content: reply });
    if (currentConfig.voiceMode !== 'mute') {
      playAudioWithLipSync('assets/audio/%E6%A1%8C%E9%9D%A2%E4%BA%92%E5%8B%95/%E7%99%82%E8%82%B2%E5%AE%89%E6%92%AB06.mp3');
    }
    openAssistantModalWithTab('todo');
    return;
  }

  // 2. 💞 戀人撒嬌：修正 data-action="couplecare" 對應，開啟戀人撒嬌面板並立即觸發當前戀人模式對話與語音
  if (actionId === 'couplecare' || actionId === 'couple_care') {
    const st = assistantState || getOfflineAssistantState();
    const curMode = (st && st.currentModeInfo) || OFFLINE_COUPLE_MODES[0];
    const reply = (curMode.introReply || `${curMode.quoteJa}\n（${curMode.quoteZh}）`).replace(/リンシ/g, name);
    showSpeech(reply);
    chatHistory.push({ role: 'assistant', content: reply });
    if (currentConfig.voiceMode !== 'mute') {
      const vCat = curMode.voiceCategory || '桌面互動';
      const vFile = curMode.voiceFile || '害羞低語11.mp3';
      playAudioWithLipSync(`assets/audio/${encodeURIComponent(vCat)}/${encodeURIComponent(vFile)}`);
    }
    openAssistantModalWithTab('couple');
    return;
  }

  // 3. 📸 情侶自拍
  if (actionId === 'selfie') {
    await triggerCoupleSelfie();
    return;
  }

  // 4. 🌙 撒嬌陪睡
  if (actionId === 'sleep') {
    await triggerBedtimeCoax(true);
    return;
  }

  // 5. ✨ 戳戳互動
  if (actionId === 'poke') {
    await handleCharacterPoke();
    return;
  }

  // 6. 🎷 吹薩克斯
  if (actionId === 'sax') {
    if (isSaxPerforming) {
      currentSaxFrameIdx = (currentSaxFrameIdx + 1) % SAX_PERFORMANCE_FRAMES.length;
      setSaxFrame(SAX_PERFORMANCE_FRAMES[currentSaxFrameIdx], false);
      return;
    }
    applyCostume('sax', false);
    const saxReply = `サックスの音色、聴きたいの？${name}のために、とっておきの曲を吹いてあげるね🎷\n（想聽薩克斯風的旋律嗎？為了${name}，我會為你吹奏特別挑選的曲子喔🎷）`;
    showSpeech(saxReply);
    chatHistory.push({ role: 'assistant', content: saxReply });
    playSaxophonePerformance('assets/audio/配樂/Kimagure Orange Road OST - Madoka no Teema - HQ Audio.mp3', `${SERVER_BASE}/audio/%E9%85%8D%E6%A8%82/Kimagure%20Orange%20Road%20OST%20-%20Madoka%20no%20Teema%20-%20HQ%20Audio.mp3`);
    return;
  }

  // 7. 🍱 吃便當 (bento)、🍛 特製咖哩 (curry)、💌 心動告白 (confess)、🌸 療癒安撫 (comfort)
  try {
    const voice = await apiBridge.getActionVoice(actionId);
    if (voice && voice.fullText) {
      if (voice.costumeId) {
        applyCostume(voice.costumeId, false);
      }
      showSpeech(voice.fullText);
      if (voice.sceneImage) {
        const titleMap = {
          bento: '🍱 まどか手作愛心便當',
          curry: '🍛 まどか特製慢燉咖哩',
          confess: '💌 まどか的深情告白',
          comfort: '🌸 まどか的溫柔擁抱與撫慰'
        };
        showBubblePhoto({
          title: titleMap[actionId] || '💞 まどか專屬互動',
          imageUrl: voice.sceneImage,
          caption: voice.fullText
        });
      }
      chatHistory.push({ role: 'user', content: `（點擊互動：${actionId}）` });
      chatHistory.push({ role: 'assistant', content: voice.fullText });
      if (chatHistory.length > 12) chatHistory = chatHistory.slice(-12);

      let mem = getOfflineMemoryState();
      mem = recordStandaloneChatMemory(mem, `（快捷互動：${actionId}）`, voice.fullText, null, 5, true);
      memoryState = mem;
      updateMemoryAndAffectionUI(memoryState);

      if (currentConfig.voiceMode !== 'mute' && (voice.audioUrl || voice.filename)) {
        const urlToPlay = voice.audioUrl || `assets/audio/${encodeURIComponent(voice.category)}/${encodeURIComponent(voice.filename)}`;
        playAudioWithLipSync(urlToPlay, voice.fallbackUrl);
      }
    }
  } catch (err) {
    console.error('播放快捷動作語音失敗:', err);
  }
}

function createFloatingEffect(x, y, icons = ['❤️', '✨', '🎷', '☕', '🎵', '💖']) {
  const icon = icons[Math.floor(Math.random() * icons.length)];
  const el = document.createElement('div');
  el.className = 'floating-effect';
  el.textContent = icon;

  const rect = characterAvatar.getBoundingClientRect();
  const relX = x - rect.left;
  const relY = y - rect.top;

  el.style.left = `${relX - 10}px`;
  el.style.top = `${relY - 10}px`;

  effectContainer.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

// -------------------------------------------------------------
// 🎵 古靈精怪留聲機 (BGM & OST Jukebox 播放核心)
// -------------------------------------------------------------
function setupMusicJukeboxUI() {
  currentTrackList = currentMusicTab === 'bgm' ? (audioLibrary.bgm || []) : (audioLibrary.ost || []);
  renderMusicTrackList();

  if (currentTrackList.length > 0) {
    updateNowPlayingInfo(currentTrackList[0]);
  }
}

function renderMusicTrackList() {
  musicTrackList.innerHTML = '';
  currentTrackList.forEach((track, index) => {
    const item = document.createElement('div');
    const isCur = currentTrackIndex === index && isMusicPlaying;
    item.className = `track-item ${isCur ? 'active' : ''}`;
    item.innerHTML = `
      <div class="track-item-info">
        <span class="track-item-title">${track.title}</span>
        <span class="track-item-subtitle">${track.subtitle || track.artist || track.mood || ''}</span>
      </div>
      <span class="track-item-badge">${isCur ? '▶ 播放中' : (track.category || '')}</span>
    `;
    item.addEventListener('click', () => {
      playTrackByIndex(index);
    });
    musicTrackList.appendChild(item);
  });
}

function setupMusicControls() {
  // 分類切換 (BGM / OST)
  document.querySelectorAll('.music-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.music-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentMusicTab = btn.dataset.tab;
      currentTrackList = currentMusicTab === 'bgm' ? (audioLibrary.bgm || []) : (audioLibrary.ost || []);
      currentTrackIndex = 0;
      renderMusicTrackList();
      if (currentTrackList.length > 0 && !isMusicPlaying) {
        updateNowPlayingInfo(currentTrackList[0]);
      }
    });
  });

  // 播放 / 暫停
  btnMusicPlay.addEventListener('click', () => {
    if (isMusicPlaying) {
      pauseBgm();
    } else {
      if (!currentBgmAudio) {
        playTrackByIndex(currentTrackIndex);
      } else {
        resumeBgm();
      }
    }
  });

  // 上一首 / 下一首
  btnMusicPrev.addEventListener('click', playPrevTrack);
  btnMusicNext.addEventListener('click', playNextTrack);

  // 播放模式切換
  btnMusicMode.addEventListener('click', () => {
    if (playbackMode === 'loop') {
      playbackMode = 'single';
      btnMusicMode.textContent = '🔂';
      btnMusicMode.title = '播放模式：單曲循環';
    } else if (playbackMode === 'single') {
      playbackMode = 'shuffle';
      btnMusicMode.textContent = '🔀';
      btnMusicMode.title = '播放模式：隨機播放';
    } else {
      playbackMode = 'loop';
      btnMusicMode.textContent = '🔁';
      btnMusicMode.title = '播放模式：列表循環';
    }
  });

  // 音量微調
  if (musicVol) {
    musicVol.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      musicVolVal.textContent = `${Math.round(v * 100)}%`;
      if (cfgBgmVol) {
        cfgBgmVol.value = v;
        bgmVolValue.textContent = `${Math.round(v * 100)}%`;
      }
      setBgmVolume(v);
    });
  }
}

function updateBgmMediaSession(track) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || '鮎川まどか 原聲音樂',
      artist: track.artist || track.subtitle || 'Kimagure Orange Road',
      album: 'まどか專屬留聲機',
      artwork: [{ src: 'assets/icon-192.png', sizes: '192x192', type: 'image/png' }]
    });
    navigator.mediaSession.setActionHandler('play', () => resumeBgm());
    navigator.mediaSession.setActionHandler('pause', () => pauseBgm());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrevTrack());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack());
  } catch (e) {}
}

function playTrackByIndex(index) {
  if (!currentTrackList || currentTrackList.length === 0) return;
  if (index < 0) index = currentTrackList.length - 1;
  if (index >= currentTrackList.length) index = 0;

  const myToken = ++bgmPlayToken;
  currentTrackIndex = index;
  const track = currentTrackList[index];
  updateNowPlayingInfo(track);
  updateBgmMediaSession(track);

  // 複用同一個持久化 Audio 實例以保留行動瀏覽器自動連播權限
  persistentBgmAudio.pause();
  currentBgmAudio = persistentBgmAudio;

  const primaryUrl = safeEncodeAudioPath(`assets/audio/${track.category}/${track.filename}`);
  persistentBgmAudio.src = primaryUrl;
  persistentBgmAudio.volume = currentConfig.bgmVolume !== undefined ? currentConfig.bgmVolume : 0.45;

  let triedFallback = false;
  persistentBgmAudio.onerror = () => {
    if (myToken !== bgmPlayToken) return;
    if (!triedFallback) {
      triedFallback = true;
      const fallbackUrl = `assets/audio/${encodeURIComponent(track.category)}/${encodeURIComponent(track.filename)}`;
      if (fallbackUrl !== primaryUrl) {
        console.warn(`[Jukebox] Primary path failed (${primaryUrl}), trying fallback: ${fallbackUrl}`);
        persistentBgmAudio.src = fallbackUrl;
        persistentBgmAudio.load();
        persistentBgmAudio.play().then(() => {
          if (myToken !== bgmPlayToken) return;
          isMusicPlaying = true;
          btnMusicPlay.textContent = '⏸';
          vinylDisc.classList.remove('paused');
          renderMusicTrackList();
        }).catch(err => {
          if (myToken !== bgmPlayToken) return;
          console.error('[Jukebox] Playback failed for fallback:', err);
          isMusicPlaying = false;
          btnMusicPlay.textContent = '▶';
          vinylDisc.classList.add('paused');
        });
        return;
      }
    }
    isMusicPlaying = false;
    btnMusicPlay.textContent = '▶';
    vinylDisc.classList.add('paused');
  };

  persistentBgmAudio.onended = () => {
    if (myToken !== bgmPlayToken) return;
    if (playbackMode === 'single') {
      persistentBgmAudio.currentTime = 0;
      persistentBgmAudio.play().catch(() => {});
    } else if (playbackMode === 'shuffle') {
      const nextIndex = Math.floor(Math.random() * currentTrackList.length);
      playTrackByIndex(nextIndex);
    } else {
      playNextTrack();
    }
  };

  persistentBgmAudio.load();
  persistentBgmAudio.play().then(() => {
    if (myToken !== bgmPlayToken) return;
    isMusicPlaying = true;
    btnMusicPlay.textContent = '⏸';
    vinylDisc.classList.remove('paused');
    renderMusicTrackList();
  }).catch(err => {
    if (myToken !== bgmPlayToken) return;
    console.warn('[Jukebox] Initial play() rejected:', err);
    if (!triedFallback) {
      triedFallback = true;
      const fallbackUrl = `assets/audio/${encodeURIComponent(track.category)}/${encodeURIComponent(track.filename)}`;
      if (fallbackUrl !== primaryUrl) {
        persistentBgmAudio.src = fallbackUrl;
        persistentBgmAudio.load();
        persistentBgmAudio.play().then(() => {
          if (myToken !== bgmPlayToken) return;
          isMusicPlaying = true;
          btnMusicPlay.textContent = '⏸';
          vinylDisc.classList.remove('paused');
          renderMusicTrackList();
        }).catch(() => {
          if (myToken !== bgmPlayToken) return;
          isMusicPlaying = false;
          btnMusicPlay.textContent = '▶';
          vinylDisc.classList.add('paused');
        });
        return;
      }
    }
    isMusicPlaying = false;
    btnMusicPlay.textContent = '▶';
    vinylDisc.classList.add('paused');
  });
}

function pauseBgm() {
  if (currentBgmAudio) {
    currentBgmAudio.pause();
  }
  isMusicPlaying = false;
  btnMusicPlay.textContent = '▶';
  vinylDisc.classList.add('paused');
  renderMusicTrackList();
}

function resumeBgm() {
  if (currentBgmAudio) {
    currentBgmAudio.play().then(() => {
      isMusicPlaying = true;
      btnMusicPlay.textContent = '⏸';
      vinylDisc.classList.remove('paused');
      renderMusicTrackList();
    });
  }
}

function playNextTrack() {
  if (playbackMode === 'shuffle') {
    const nextIdx = Math.floor(Math.random() * currentTrackList.length);
    playTrackByIndex(nextIdx);
  } else {
    playTrackByIndex(currentTrackIndex + 1);
  }
}

function playPrevTrack() {
  playTrackByIndex(currentTrackIndex - 1);
}

function updateNowPlayingInfo(track) {
  if (!track) return;
  musicNowTitle.textContent = track.title;
  musicNowSubtitle.textContent = track.subtitle || track.artist || track.mood || '古靈精怪經典原聲';
}

function setBgmVolume(vol) {
  currentConfig.bgmVolume = vol;
  if (currentBgmAudio) {
    currentBgmAudio.volume = vol;
  }
  apiBridge.saveConfig({ bgmVolume: vol });
}

// 語音播放時自動讓 BGM 降低音量 (Auto-Ducking)
function duckBgm(duck) {
  if (!currentBgmAudio) return;
  const baseVol = currentConfig.bgmVolume !== undefined ? currentConfig.bgmVolume : 0.45;
  if (duck) {
    currentBgmAudio.volume = baseVol * 0.25;
  } else {
    currentBgmAudio.volume = baseVol;
  }
}

// 晚間 11:00 後定時提醒「撒嬌」陪睡引擎 (Bedtime Affection & Coaxing Engine)
let lastBedtimeWindow = '';

async function triggerBedtimeCoax(isManual = false) {
  // 1. 若開啟了時段自動換裝，依當前精準時段自動切換夜晚(night)或居家服(home)
  if (currentConfig.autoTimeCostume !== false && currentConfig.currentCostume !== 'night' && currentConfig.currentCostume !== 'home' && currentConfig.currentCostume !== 'bath') {
    checkTimeBasedCostume(false, true);
  }

  // 2. 噴射溫馨夜晚睡意特效
  const rect = characterAvatar.getBoundingClientRect();
  const effX = rect.left + rect.width / 2;
  const effY = rect.top + rect.height * 0.4;
  for (let i = 0; i < 4; i++) {
    setTimeout(() => {
      createFloatingEffect(effX + (Math.random() * 40 - 20), effY + (Math.random() * 30 - 15), ['🌙', '⭐', '💤', '💖', '🛌']);
    }, i * 220);
  }

  // 3. 取得撒嬌陪睡專屬語音
  try {
    const voice = await apiBridge.getBedtimeVoice();
    if (voice && (voice.audioUrl || voice.filename)) {
      showSpeech(voice.fullText);
      if (currentConfig.voiceMode !== 'mute') {
        const urlToPlay = voice.audioUrl || `assets/audio/${encodeURIComponent(voice.category)}/${encodeURIComponent(voice.filename)}`;
        playAudioWithLipSync(urlToPlay, voice.fallbackUrl);
      }
    }
  } catch (err) {
    console.warn('撒嬌陪睡語音載入失敗:', err);
    const name = currentConfig.userName || 'リンシ';
    showSpeech(`ねえ、${name}……もう夜の11時過ぎよ？まだパソコン見てるの？早くベッドに来て……一緒に寝ましょ？\n（吶、${name}……已經超過晚上11點了喔？還在看電腦嗎？快點進被窩來……一起睡好嗎？）`);
  }
}

function checkBedtimeReminder() {
  if (currentConfig.bedtimeReminder === false) return;
  const now = new Date();
  const hour = now.getHours();
  const minute = now.getMinutes();

  // 晚間 11:00 後 (23:00 ~ 05:00)
  if (hour >= 23 || hour < 5) {
    const windowKey = `${hour}:${Math.floor(minute / 30)}`;
    if (lastBedtimeWindow !== windowKey) {
      lastBedtimeWindow = windowKey;
      triggerBedtimeCoax(false);
    }
  }
}

// 每分鐘精準檢查一次時段造型，每 30 秒檢查一次晚間 11:00 後撒嬌陪睡提醒與跨日天數累加
function setupIdleGreetings() {
  setInterval(() => {
    checkTimeBasedCostume(true, false);
  }, 60 * 1000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkTimeBasedCostume(false, false);
    }
  });
  window.addEventListener('focus', () => {
    checkTimeBasedCostume(false, false);
  });

  setInterval(() => {
    checkBedtimeReminder();
    if (memoryState && memoryState.lastActiveDate !== formatLocalDateYMD()) {
      memoryState = getOfflineMemoryState();
      updateMemoryAndAffectionUI(memoryState);
    }
  }, 30 * 1000);

  // 啟動 3 秒後進行初次晚間陪睡檢查
  setTimeout(() => {
    checkBedtimeReminder();
  }, 3000);
}

// -------------------------------------------------------------
// 💖 永久對話記憶與好感度日記 + 📸 情侶 POV 自拍 & PixAI 指令集模組
// -------------------------------------------------------------
function setupMemoryAndPovListeners() {
  const openMemoryModal = async () => {
    try {
      memoryState = await apiBridge.getMemoryState();
      updateMemoryAndAffectionUI(memoryState);
    } catch (e) {}
    if (memoryModal) memoryModal.classList.remove('hidden');
  };

  if (btnMemory) btnMemory.addEventListener('click', openMemoryModal);
  if (affectionBadge) affectionBadge.addEventListener('click', openMemoryModal);
  if (btnCloseMemory) btnCloseMemory.addEventListener('click', () => memoryModal.classList.add('hidden'));

  if (btnPov) {
    btnPov.addEventListener('click', async () => {
      try {
        povData = await apiBridge.getPovData();
        renderPovGalleryAndPrompts();
      } catch (e) {}
      if (povModal) povModal.classList.remove('hidden');
    });
  }
  if (btnClosePov) btnClosePov.addEventListener('click', () => povModal.classList.add('hidden'));

  // 對話輸入框旁的 📸 立即自拍鍵
  if (btnQuickSelfie) {
    btnQuickSelfie.addEventListener('click', () => {
      triggerCoupleSelfie();
    });
  }

  // 氣泡內拍立得小卡按鈕
  if (bubblePhotoImg) {
    bubblePhotoImg.addEventListener('click', () => {
      if (currentBubblePhoto) openPhotoLightbox(currentBubblePhoto);
    });
  }
  if (btnBubbleZoom) {
    btnBubbleZoom.addEventListener('click', () => {
      if (currentBubblePhoto) openPhotoLightbox(currentBubblePhoto);
    });
  }
  if (btnBubblePrompt) {
    btnBubblePrompt.addEventListener('click', () => {
      if (currentBubblePhoto && currentBubblePhoto.pixaiPrompt) {
        copyTextToClipboard(currentBubblePhoto.pixaiPrompt, '已複製此張情侶 POV 照片的 PixAI 繪圖指令！');
      }
    });
  }
  if (btnBubbleClosePhoto) {
    btnBubbleClosePhoto.addEventListener('click', () => hideBubblePhoto());
  }

  // 記憶日記分頁切換
  document.querySelectorAll('.memory-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.memory-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.getAttribute('data-memtab');
      const panelFacts = document.getElementById('mem-panel-facts');
      const panelLogs = document.getElementById('mem-panel-logs');
      if (tab === 'facts') {
        panelFacts.classList.remove('hidden');
        panelLogs.classList.add('hidden');
      } else {
        panelFacts.classList.add('hidden');
        panelLogs.classList.remove('hidden');
      }
    });
  });

  // 新增永久記憶事項
  const inputNewFact = document.getElementById('input-new-fact');
  const btnAddFact = document.getElementById('btn-add-fact');
  const handleAddFact = async () => {
    if (!inputNewFact) return;
    const val = inputNewFact.value.trim();
    if (!val) return;
    inputNewFact.value = '';
    const res = await apiBridge.addMemoryFact(val, 'user_note');
    if (res && res.memory) {
      memoryState = res.memory;
      updateMemoryAndAffectionUI(memoryState);
      const name = currentConfig.userName || 'リンシ';
      showSpeech(`ちゃんと心に刻んだわよ、${name}！「${val}」……私たちの大切な記憶として、ずっと覚えておくからね💖\n（已經好好記在心底囉，${name}！「${val}」……作為我們珍貴的記憶，我會永遠記住並在對話中放在心上的💖）`);
      const rect = characterAvatar.getBoundingClientRect();
      createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['📌', '💖', '✨']);
    }
  };
  if (btnAddFact) btnAddFact.addEventListener('click', handleAddFact);
  if (inputNewFact) {
    inputNewFact.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleAddFact();
    });
  }

  // 搜尋與清空對話紀錄
  const inputSearchLog = document.getElementById('input-search-log');
  if (inputSearchLog) {
    inputSearchLog.addEventListener('input', () => {
      renderMemoryLogsList(memoryState ? memoryState.conversationLog : [], inputSearchLog.value.trim());
    });
  }
  const btnClearLogs = document.getElementById('btn-clear-logs');
  if (btnClearLogs) {
    btnClearLogs.addEventListener('click', async () => {
      if (!confirm('確定要清空歷史對話紀錄嗎？（好感度與永久記憶備忘錄會完整保留）')) return;
      const res = await apiBridge.clearChatHistory();
      if (res && res.memory) {
        memoryState = res.memory;
        chatHistory = [];
        updateMemoryAndAffectionUI(memoryState);
      }
    });
  }

  // POV 分頁切換由 initV22Features() 統一處理 (gallery / movies / intimate)

  // POV 模態框內的「現在自拍一張發給我」
  const btnPovSnapRandom = document.getElementById('btn-pov-snap-random');
  if (btnPovSnapRandom) {
    btnPovSnapRandom.addEventListener('click', async () => {
      if (povModal) povModal.classList.add('hidden');
      await triggerCoupleSelfie();
    });
  }

  // 匯入自訂 PixAI 新照片
  const inputImportPovFile = document.getElementById('input-import-pov-file');
  if (inputImportPovFile) {
    inputImportPovFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const defaultTitle = file.name.replace(/\.[^.]+$/, '');
        const title = prompt('請輸入這張情侶 POV 照片的標題：', defaultTitle) || defaultTitle;
        const pixaiPrompt = prompt('（選填）貼上這張照片的 PixAI 繪圖指令以供日後複製：', '') || '';
        const res = await apiBridge.importPovPhoto({
          title,
          dataUrl: reader.result,
          pixaiPrompt
        });
        if (res && res.success) {
          povData = await apiBridge.getPovData();
          renderPovGalleryAndPrompts();
          if (res.photo) {
            if (povModal) povModal.classList.add('hidden');
            deliverPovPhotoToChat(res.photo);
          }
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
  }

  // 智慧自訂場景 → PixAI 英文指令產生器
  const inputPixaiScene = document.getElementById('input-pixai-scene');
  const selectPixaiLens = document.getElementById('select-pixai-lens');
  const btnGenPixai = document.getElementById('btn-gen-pixai');
  const pixaiGenResult = document.getElementById('pixai-gen-result');
  const textareaPixaiOutput = document.getElementById('textarea-pixai-output');

  const handleGeneratePixai = async () => {
    const scene = inputPixaiScene ? inputPixaiScene.value.trim() : '';
    const lens = selectPixaiLens ? selectPixaiLens.value : '50mm';
    const res = await apiBridge.generatePixAIPrompt(scene || 'romantic couple date with Madoka', lens, 'golden hour');
    if (res && res.prompt) {
      lastGeneratedPixAI = res;
      if (textareaPixaiOutput) textareaPixaiOutput.value = res.prompt;
      if (pixaiGenResult) pixaiGenResult.classList.remove('hidden');
    }
  };
  if (btnGenPixai) btnGenPixai.addEventListener('click', handleGeneratePixai);

  const btnCopyGenPrompt = document.getElementById('btn-copy-gen-prompt');
  if (btnCopyGenPrompt) {
    btnCopyGenPrompt.addEventListener('click', () => {
      if (textareaPixaiOutput && textareaPixaiOutput.value) {
        copyTextToClipboard(textareaPixaiOutput.value, '已複製正面 PixAI Prompt！');
      }
    });
  }
  const btnCopyGenNeg = document.getElementById('btn-copy-gen-neg');
  if (btnCopyGenNeg) {
    btnCopyGenNeg.addEventListener('click', () => {
      const neg = (lastGeneratedPixAI && lastGeneratedPixAI.negativePrompt) || povData.commonNegativePrompt || '';
      if (neg) copyTextToClipboard(neg, '已複製 Negative Prompt（負面排除詞）！');
    });
  }
  const btnCopyCharLock = document.getElementById('btn-copy-char-lock');
  if (btnCopyCharLock) {
    btnCopyCharLock.addEventListener('click', () => {
      const lock = (lastGeneratedPixAI && lastGeneratedPixAI.characterLock) || povData.characterLock || '';
      if (lock) copyTextToClipboard(lock, '已複製鮎川まどか角色鎖定詞 (Character Lock)！');
    });
  }

  // Lightbox 事件
  if (btnCloseLightbox) {
    btnCloseLightbox.addEventListener('click', () => photoLightbox.classList.add('hidden'));
  }
  const btnLightboxSendChat = document.getElementById('btn-lightbox-send-chat');
  if (btnLightboxSendChat) {
    btnLightboxSendChat.addEventListener('click', () => {
      if (currentLightboxPhoto) {
        photoLightbox.classList.add('hidden');
        if (povModal) povModal.classList.add('hidden');
        deliverPovPhotoToChat(currentLightboxPhoto);
      }
    });
  }
  const btnLightboxCopyPrompt = document.getElementById('btn-lightbox-copy-prompt');
  if (btnLightboxCopyPrompt) {
    btnLightboxCopyPrompt.addEventListener('click', () => {
      if (currentLightboxPhoto && currentLightboxPhoto.pixaiPrompt) {
        copyTextToClipboard(currentLightboxPhoto.pixaiPrompt, '已複製此照片的 PixAI 繪圖指令！');
      }
    });
  }
}

async function triggerCoupleSelfie(photoIdOrQuery = '') {
  try {
    const res = await apiBridge.snapPovPhoto(photoIdOrQuery);
    if (res && res.photo) {
      if (res.memory) {
        memoryState = res.memory;
        updateMemoryAndAffectionUI(memoryState);
      }
      deliverPovPhotoToChat(res.photo);
    }
  } catch (err) {
    console.error('自拍發送失敗:', err);
  }
}

function deliverPovPhotoToChat(photo) {
  if (!photo) return;
  const normalized = (typeof normalizePovItem === 'function') ? normalizePovItem(photo) : photo;
  if (normalized.costumeId) {
    applyCostume(normalized.costumeId, false);
  }
  const name = currentConfig.userName || 'リンシ';
  const fallbackCaption = (normalized.captionJa && normalized.captionZh)
    ? `${normalized.captionJa}\n（${normalized.captionZh}）`
    : (normalized.captionJa || normalized.captionZh || `ほら、${name}、今撮ったツーショットよ📸`);
  const replyText = (normalized.caption || fallbackCaption).replace(/リンシ/g, name);
  const ttsLine = (normalized.tts || replyText.split('\n')[0]).replace(/リンシ/g, name);

  showSpeech(replyText);
  showBubblePhoto(normalized);

  const rect = characterAvatar.getBoundingClientRect();
  createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['📸', '💖', '✨', '🥰']);

  if (currentConfig.voiceMode !== 'mute') {
    apiBridge.generateTTS(ttsLine).then(ttsRes => {
      if (ttsRes && ttsRes.audioDataUrl) {
        playAudioWithLipSync(ttsRes.audioDataUrl);
      }
    }).catch(() => {});
  }
}

function openPhotoLightbox(photo) {
  if (!photo || !photoLightbox) return;
  const normalized = (typeof normalizePovItem === 'function') ? normalizePovItem(photo) : photo;
  const imgUrl = normalized.imageUrl || normalized.image || '';
  const titleStr = normalized.title || normalized.titleZh || normalized.titleJa || '情侶 POV 自拍';
  const capStr = normalized.caption || ((normalized.captionJa && normalized.captionZh)
    ? `${normalized.captionJa}\n（${normalized.captionZh}）`
    : (normalized.captionJa || normalized.captionZh || ''));
  currentLightboxPhoto = { ...normalized, imageUrl: imgUrl, title: titleStr, caption: capStr };
  const img = document.getElementById('lightbox-img');
  const title = document.getElementById('lightbox-title');
  const caption = document.getElementById('lightbox-caption');
  if (img) img.src = imgUrl;
  if (title) title.textContent = `📸 ${titleStr}`;
  if (caption) caption.innerHTML = capStr.replace(/\n/g, '<br>');
  photoLightbox.classList.remove('hidden');
}

let lastDisplayedAffectionLevel = null;

function updateMemoryAndAffectionUI(state) {
  if (!state) return;
  const computedLv = getAffectionLevelInfo(state.affectionScore);
  const lv = (state.levelInfo && state.levelInfo.score === state.affectionScore)
    ? state.levelInfo
    : computedLv;
  state.levelInfo = lv;

  if (lastDisplayedAffectionLevel !== null && lv.level > lastDisplayedAffectionLevel) {
    const rect = characterAvatar.getBoundingClientRect();
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        createFloatingEffect(rect.left + rect.width * (0.3 + Math.random() * 0.4), rect.top + rect.height * 0.35, ['💍', '💖', '👑', '🎉', '✨']);
      }, i * 180);
    }
  }
  lastDisplayedAffectionLevel = lv.level;

  const iconChar = (lv.badge && lv.badge.split(' ')[0]) || '💖';
  if (affectionBadge) {
    affectionBadge.textContent = `${iconChar} ${state.affectionScore}pt・Lv.${lv.level} ${lv.titleZh}`;
  }

  const stageBadge = document.getElementById('mem-stage-badge');
  const stageDesc = document.getElementById('mem-stage-desc');
  const scoreNum = document.getElementById('mem-score-num');
  const progressFill = document.getElementById('mem-progress-fill');
  const vnAffectionFill = document.getElementById('vn-affection-fill');
  const statDays = document.getElementById('mem-stat-days');
  const statStreak = document.getElementById('mem-stat-streak');
  const statChats = document.getElementById('mem-stat-chats');
  const statNext = document.getElementById('mem-stat-next');

  if (stageBadge) stageBadge.textContent = `${lv.badge || `Lv.${lv.level} ${lv.titleZh}`} (${lv.titleJa || ''})`;
  if (stageDesc) stageDesc.textContent = lv.descZh || '';
  if (scoreNum) scoreNum.textContent = state.affectionScore;
  const pct = lv.progressPercent !== undefined ? lv.progressPercent : 35;
  if (progressFill) progressFill.style.width = `${pct}%`;
  if (vnAffectionFill) vnAffectionFill.style.width = `${pct}%`;
  if (statDays) statDays.textContent = `📅 相伴第 ${state.daysTogether || 1} 天`;
  if (statStreak) statStreak.textContent = `🔥 連續 ${state.streakDays || 1} 天`;
  if (statChats) statChats.textContent = `💬 對話 ${state.totalChats || 0} 次`;
  if (statNext) {
    statNext.textContent = lv.nextMin
      ? `🎯 距離下一階段 (Lv.${lv.level + 1})：${lv.nextMin} pt（還差 ${Math.max(0, lv.nextMin - state.affectionScore)} pt）`
      : '👑 已達成最高羈絆等級（橙路永恆摯愛）！';
  }

  renderMemoryFactsList(state.memoryFacts || []);
  const searchInput = document.getElementById('input-search-log');
  renderMemoryLogsList(state.conversationLog || [], searchInput ? searchInput.value.trim() : '');
}

function renderMemoryFactsList(facts) {
  const listEl = document.getElementById('memory-facts-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const validFacts = (facts || []).filter(item => {
    const t = item && (item.content || item.text || item.fact || '');
    return String(t).trim().length > 0;
  });

  if (validFacts.length === 0) {
    listEl.innerHTML = '<div style="color:#888; font-size:11.5px; text-align:center; padding:14px 6px;">目前還沒有記錄特別事項喔！你可以在上方手動新增，或在對話中告訴まどか「我喜歡...」、「記住...」，她就會自動寫進永久日記裡💖</div>';
    return;
  }

  validFacts.forEach(item => {
    const row = document.createElement('div');
    row.className = 'mem-fact-item';
    const textVal = String(item.content || item.text || item.fact || '').trim();
    row.innerHTML = `
      <span>📌 ${escapeHtml(textVal)}</span>
      <button class="mem-fact-del" title="刪除此條記憶">✕</button>
    `;
    row.querySelector('.mem-fact-del').addEventListener('click', async () => {
      const res = await apiBridge.deleteMemoryFact(item.id);
      if (res && res.memory) {
        memoryState = res.memory;
        updateMemoryAndAffectionUI(memoryState);
      }
    });
    listEl.appendChild(row);
  });
}

function renderMemoryLogsList(logs, keyword = '') {
  const listEl = document.getElementById('memory-logs-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const filtered = (logs || []).filter(item => {
    if (!keyword) return true;
    return (item.content || '').toLowerCase().includes(keyword.toLowerCase());
  }).slice().reverse();

  if (filtered.length === 0) {
    listEl.innerHTML = '<div style="color:#888; font-size:11.5px; text-align:center; padding:14px 6px;">尚無符合的對話紀錄。</div>';
    return;
  }

  const userName = currentConfig.userName || 'リンシ';
  filtered.slice(0, 80).forEach(item => {
    const div = document.createElement('div');
    const isUser = item.role === 'user';
    div.className = `mem-log-item ${isUser ? 'user-msg' : ''}`;
    const timeStr = item.timestamp || '';
    const deltaStr = item.affectionDelta ? `<span style="color:#ff85a2;">+${item.affectionDelta}💖</span>` : '';
    div.innerHTML = `
      <div class="mem-log-meta">
        <strong>${isUser ? `🧑 ${escapeHtml(userName)}` : '🎷 まどか'}</strong>
        <span>${escapeHtml(timeStr)} ${deltaStr}</span>
      </div>
      <div>${escapeHtml(item.content).replace(/\n/g, '<br>')}</div>
    `;
    listEl.appendChild(div);
  });
}

function renderPovGalleryAndPrompts() {
  if (typeof renderPovGalleryAndPromptsV22 === 'function') {
    return renderPovGalleryAndPromptsV22();
  }
  const galleryGrid = document.getElementById('pov-gallery-grid');
  const photos = (povData && povData.photos) ? povData.photos : [];

  if (galleryGrid) {
    galleryGrid.innerHTML = '';
    photos.forEach(photo => {
      const card = document.createElement('div');
      card.className = 'pov-card';
      const titleStr = photo.title || photo.titleZh || photo.titleJa || '情侶 POV 自拍';
      const imgUrl = photo.imageUrl || photo.image;
      card.innerHTML = `
        <img src="${imgUrl}" alt="${escapeHtml(titleStr)}" loading="lazy">
        <div class="pov-card-body">
          <div class="pov-card-title">${escapeHtml(titleStr)}</div>
          <div class="pov-card-btns">
            <button class="btn-pov-zoom">🔍 放大欣賞</button>
            <button class="btn-pov-send">💬 發送互動</button>
          </div>
        </div>
      `;
      card.querySelector('img').addEventListener('click', () => openPhotoLightbox(photo));
      card.querySelector('.btn-pov-zoom').addEventListener('click', () => openPhotoLightbox(photo));
      card.querySelector('.btn-pov-send').addEventListener('click', () => {
        if (povModal) povModal.classList.add('hidden');
        deliverPovPhotoToChat(photo);
      });
      galleryGrid.appendChild(card);
    });
  }
}


function copyTextToClipboard(text, toastMsg) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showSpeech(`📋 ${toastMsg}`);
    }).catch(() => {
      fallbackCopy(text, toastMsg);
    });
  } else {
    fallbackCopy(text, toastMsg);
  }
}

function fallbackCopy(text, toastMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showSpeech(`📋 ${toastMsg}`);
  } catch (e) {}
  document.body.removeChild(ta);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =============================================================
// ⏰ まどか隨身生活助理 (早晨喚醒鬧鐘 / 待辦清單) + 💞 6 大戀人關懷撒嬌模式與男友加油站
// =============================================================
function openAssistantModalWithTab(tabName = 'todo') {
  apiBridge.getAssistantState().then(st => {
    if (st) {
      assistantState = st;
      renderAssistantAllUI();
    }
  }).catch(() => {});

  if (assistantModal) assistantModal.classList.remove('hidden');
  switchAssistantTab(tabName);
}

function switchAssistantTab(tabName) {
  const norm = (tabName === 'todos' || tabName === 'todo') ? 'todos'
    : (tabName === 'alarms' || tabName === 'alarm') ? 'alarms'
    : 'couple';

  document.querySelectorAll('.assistant-tab-btn').forEach(btn => {
    const raw = btn.getAttribute('data-assttab') || btn.getAttribute('data-asttab');
    const bNorm = (raw === 'todos' || raw === 'todo') ? 'todos'
      : (raw === 'alarms' || raw === 'alarm') ? 'alarms'
      : 'couple';
    if (bNorm === norm) btn.classList.add('active');
    else btn.classList.remove('active');
  });
  const pTodo = document.getElementById('asst-panel-todos') || document.getElementById('ast-panel-todo');
  const pAlarm = document.getElementById('asst-panel-alarms') || document.getElementById('ast-panel-alarm');
  const pCouple = document.getElementById('asst-panel-couple') || document.getElementById('ast-panel-couple');
  if (pTodo) pTodo.classList.toggle('hidden', norm !== 'todos');
  if (pAlarm) pAlarm.classList.toggle('hidden', norm !== 'alarms');
  if (pCouple) pCouple.classList.toggle('hidden', norm !== 'couple');
}

function setupAssistantAndCareListeners() {
  if (btnAssistant) {
    btnAssistant.addEventListener('click', () => openAssistantModalWithTab('todos'));
  }
  if (coupleModeBadge) {
    coupleModeBadge.addEventListener('click', () => openAssistantModalWithTab('couple'));
  }
  if (btnCloseAssistant) {
    btnCloseAssistant.addEventListener('click', () => assistantModal.classList.add('hidden'));
  }

  document.querySelectorAll('.assistant-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchAssistantTab(btn.getAttribute('data-assttab') || btn.getAttribute('data-asttab'));
    });
  });

  // 1. 新增待辦事項 (To-Do)
  const inputTodoTitle = document.getElementById('input-todo-title');
  const selectTodoCategory = document.getElementById('select-todo-category');
  const inputTodoTime = document.getElementById('input-todo-time');
  const btnAddTodo = document.getElementById('btn-add-todo');

  const handleAddTodo = async () => {
    if (!inputTodoTitle) return;
    const title = inputTodoTitle.value.trim();
    if (!title) return;
    const category = selectTodoCategory ? selectTodoCategory.value : 'work';
    const reminderTime = inputTodoTime ? inputTodoTime.value : '';
    inputTodoTitle.value = '';
    if (inputTodoTime) inputTodoTime.value = '';

    const res = await apiBridge.addTodo({ title, category, reminderTime });
    if (res && res.state) {
      assistantState = res.state;
      renderAssistantAllUI();
      showSpeech(`了解よ、リンシ！📝 To-Doに「${title}」${reminderTime ? `（⏰ ${reminderTime}）` : ''}をメモしておいたわ。終わったらチェックしてね！\n（收到囉，リンシ！已經幫你在待辦清單記下「${title}」了，完成後記得打勾讓我誇獎你喔！）`);
    }
  };
  if (btnAddTodo) btnAddTodo.addEventListener('click', handleAddTodo);
  if (inputTodoTitle) {
    inputTodoTitle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleAddTodo();
    });
  }

  // 2. 新增早晨喚醒鬧鐘 (Alarm)
  const inputAlarmTime = document.getElementById('input-alarm-time');
  const selectAlarmMode = document.getElementById('select-alarm-mode');
  const inputAlarmLabel = document.getElementById('input-alarm-label');
  const btnAddAlarm = document.getElementById('btn-add-alarm');

  const handleAddAlarm = async () => {
    const time = inputAlarmTime ? inputAlarmTime.value : '07:30';
    const mode = selectAlarmMode ? selectAlarmMode.value : 'sweet';
    const label = (inputAlarmLabel && inputAlarmLabel.value.trim()) || '早安晨曦喚醒・まどか叫你起床☀️';
    if (inputAlarmLabel) inputAlarmLabel.value = '';

    const res = await apiBridge.addAlarm({ time, mode, label });
    if (res && res.state) {
      assistantState = res.state;
      renderAssistantAllUI();
      showSpeech(`⏰ ${time} に目覚ましアラーム「${label}」をセットしたわよ！朝になったら私が起こしてあげるからね💖\n（已經幫你設定好 ${time} 的喚醒鬧鐘「${label}」囉！到了早上我會親自叫你起床喔💖）`);
    }
  };
  if (btnAddAlarm) btnAddAlarm.addEventListener('click', handleAddAlarm);

  // 立即試聽早晨喚醒畫面與原聲
  const btnTestWakeupNow = document.getElementById('btn-test-wakeup-alarm') || document.getElementById('btn-test-wakeup-now');
  if (btnTestWakeupNow) {
    btnTestWakeupNow.addEventListener('click', async () => {
      const mode = selectAlarmMode ? selectAlarmMode.value : 'sweet';
      if (assistantModal) assistantModal.classList.add('hidden');
      const payload = await apiBridge.triggerAlarm('', mode);
      showWakeupAlarmOverlay(payload);
    });
  }

  // 開啟系統通知權限
  const btnEnableNotify = document.getElementById('btn-enable-notify');
  if (btnEnableNotify) {
    updateNotifyButtonText(btnEnableNotify);
    btnEnableNotify.addEventListener('click', async () => {
      if (!('Notification' in window)) {
        alert('此瀏覽器環境不支援系統通知，但開啟畫面時仍會正常響鈴！');
        return;
      }
      const perm = await Notification.requestPermission();
      updateNotifyButtonText(btnEnableNotify);
      if (perm === 'granted') {
        new Notification('🎷 鮎川まどか 隨身助理', {
          body: 'リンシ、通知の許可ありがとう！これから時間になったらちゃんとお知らせするわね💖',
          icon: 'assets/icon-192.png'
        });
      }
    });
  }

  // 3. 男友心情急救站 (Boyfriend Mood Rescue Buttons)
  document.querySelectorAll('.mood-chip-btn, .mood-rescue-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const moodKey = btn.getAttribute('data-mood');
      if (assistantModal) assistantModal.classList.add('hidden');
      await handlePartnerMoodCare(moodKey);
    });
  });

  // 4. 全螢幕早晨喚醒鬧鐘 Overlay 按鈕
  const btnWakeupDismiss = document.getElementById('btn-wakeup-dismiss');
  const btnWakeupSnooze = document.getElementById('btn-wakeup-snooze');

  if (btnWakeupDismiss) {
    btnWakeupDismiss.addEventListener('click', async () => {
      snoozeUntilTime = '';
      if (wakeupOverlay) wakeupOverlay.classList.add('hidden');
      const name = currentConfig.userName || 'リンシ';
      showSpeech(`おはよう、${name}！今日も一日、私がずっとそばで応援してるからね☀️💖\n（早安，${name}！今天一整天我也會一直在你身邊為你加油喔☀️💖）`);
      const rect = characterAvatar.getBoundingClientRect();
      createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['☀️', '💖', '🍱', '✨']);
      try {
        const res = await apiBridge.recordActionMemory('wakeup_kiss');
        if (res && res.memory) {
          memoryState = res.memory;
          updateMemoryAndAffectionUI(memoryState);
        }
      } catch (e) {}
    });
  }

  if (btnWakeupSnooze) {
    btnWakeupSnooze.addEventListener('click', () => {
      const d = new Date(Date.now() + 5 * 60 * 1000);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      snoozeUntilTime = `${hh}:${mm}`;
      if (wakeupOverlay) wakeupOverlay.classList.add('hidden');
      showSpeech(`もう……あと5分だけよ（${snoozeUntilTime}）？二度寝しすぎたらキスして起こすからね😴💋\n（真是的……就再讓你賴床 5 分鐘到 ${snoozeUntilTime} 喔？再睡過頭我就要親醒你囉😴💋）`);
    });
  }

  // 啟動每 10 秒一次的精準鬧鐘與待辦提醒巡檢器
  setInterval(checkAlarmsAndReminders, 10000);
}

function updateNotifyButtonText(btn) {
  if (!btn || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    btn.textContent = '✅ 手機/桌面系統通知已啟用';
  } else if (Notification.permission === 'denied') {
    btn.textContent = '⚠️ 系統通知已被封鎖 (請於瀏覽器設定開啟)';
  } else {
    btn.textContent = '📲 點擊開啟手機/桌面通知權限';
  }
}

function renderAssistantAllUI() {
  if (!assistantState) assistantState = getOfflineAssistantState();

  // 更新頂部戀人模式徽章
  const modeInfo = assistantState.currentModeInfo || OFFLINE_COUPLE_MODES.find(m => m.id === assistantState.coupleMode) || OFFLINE_COUPLE_MODES[0];
  if (coupleModeBadge && modeInfo) {
    coupleModeBadge.textContent = modeInfo.badge || '💞 療癒傾聽';
  }

  renderAssistantTodoList(assistantState.todos || []);
  renderAssistantAlarmList(assistantState.alarms || []);
  renderCoupleModesGrid(assistantState.coupleModeList || OFFLINE_COUPLE_MODES, assistantState.coupleMode || 'healing');
}

function renderAssistantTodoList(todos) {
  const listEl = document.getElementById('assistant-todo-list');
  const countBadge = document.getElementById('todo-progress-badge');
  if (!listEl) return;

  const doneCount = todos.filter(t => t.completed).length;
  if (countBadge) {
    countBadge.textContent = `已完成 ${doneCount} / ${todos.length}`;
  }

  listEl.innerHTML = '';
  if (todos.length === 0) {
    listEl.innerHTML = '<div style="color:#aaa; font-size:11.5px; text-align:center; padding:16px 8px;">目前沒有待辦事項喔！可以在上方新增，或直接在對話框跟まどか說「提醒我下午3點開會」📝</div>';
    return;
  }

  const catLabels = {
    work: '💼 工作衝刺',
    home: '🏠 居家日常',
    date: '☕ 戀人約會',
    music: '🎷 音樂休閒',
    night: '🌙 晚間放鬆'
  };

  todos.forEach(item => {
    const row = document.createElement('div');
    row.className = `todo-item ${item.completed ? 'completed' : ''}`;
    const thumbSrc = item.sceneImage || 'assets/pov_photos/pov_21_office_ol.webp';
    row.innerHTML = `
      <input type="checkbox" class="todo-checkbox" ${item.completed ? 'checked' : ''} title="勾選完成任務 (+8💖)">
      <img src="${thumbSrc}" class="todo-scene-thumb" alt="scene" title="點擊放大まどか應援插圖">
      <div class="todo-info">
        <div class="todo-title">${escapeHtml(item.title)}</div>
        <div class="todo-meta">
          <span>${catLabels[item.category] || '📝 待辦'}</span>
          ${item.reminderTime ? `<span class="todo-time-badge">⏰ ${escapeHtml(item.reminderTime)}</span>` : ''}
        </div>
      </div>
      <button class="todo-del-btn" title="刪除">✕</button>
    `;

    row.querySelector('.todo-checkbox').addEventListener('change', async () => {
      const res = await apiBridge.toggleTodo(item.id);
      if (res && res.state) {
        assistantState = res.state;
        renderAssistantAllUI();
      }
      if (res && res.memory) {
        memoryState = res.memory;
        updateMemoryAndAffectionUI(memoryState);
      }
      if (res && res.justCompleted) {
        const rect = characterAvatar.getBoundingClientRect();
        createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['🎉', '💖', '✨', '👏']);
        if (res.praiseReply) showSpeech(res.praiseReply);
        if (item.sceneImage) {
          showBubblePhoto({
            title: `✅ 完成任務：${item.title}`,
            imageUrl: item.sceneImage,
            caption: res.praiseReply
          });
        }
        if (currentConfig.voiceMode !== 'mute' && res.voice) {
          const vUrl = res.voice.audioUrl || `assets/audio/${encodeURIComponent(res.voice.category)}/${encodeURIComponent(res.voice.filename)}`;
          playAudioWithLipSync(vUrl, res.voice.fallbackUrl);
        }
      }
    });

    row.querySelector('.todo-scene-thumb').addEventListener('click', () => {
      openPhotoLightbox({
        title: item.title,
        imageUrl: thumbSrc,
        caption: `まどか陪你一起完成的專屬應援插圖💖`
      });
    });

    row.querySelector('.todo-del-btn').addEventListener('click', async () => {
      const res = await apiBridge.deleteTodo(item.id);
      if (res && res.state) {
        assistantState = res.state;
        renderAssistantAllUI();
      }
    });

    listEl.appendChild(row);
  });
}

function renderAssistantAlarmList(alarms) {
  const listEl = document.getElementById('assistant-alarm-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  if (alarms.length === 0) {
    listEl.innerHTML = '<div style="color:#aaa; font-size:11.5px; text-align:center; padding:16px 8px;">尚未設定喚醒鬧鐘。立即在上方新增一個早晨鬧鐘，讓まどか每天叫你起床吧☀️</div>';
    return;
  }

  const modeNames = {
    sweet: '🥰 甜蜜溫柔喚醒',
    tsundere: '😤 傲嬌元氣叫床',
    special: '🎷 專屬深情喚醒',
    bento: '🍱 早安愛心便當'
  };

  alarms.forEach(alarm => {
    const row = document.createElement('div');
    row.className = `alarm-item ${alarm.enabled ? '' : 'disabled'}`;
    row.innerHTML = `
      <div class="alarm-left">
        <span class="alarm-time-display">${escapeHtml(alarm.time)}</span>
        <div class="alarm-meta">
          <div class="alarm-label-text">${escapeHtml(alarm.label || '早安晨曦喚醒')}</div>
          <span class="alarm-mode-tag">${modeNames[alarm.mode] || modeNames.sweet}</span>
        </div>
      </div>
      <div class="alarm-actions">
        <button class="polaroid-mini-btn btn-preview-this-alarm" title="立即試聽此鬧鐘">🔔 試聽</button>
        <button class="alarm-toggle-btn ${alarm.enabled ? 'on' : ''}">${alarm.enabled ? '開啟中' : '已關閉'}</button>
        <button class="todo-del-btn" title="刪除此鬧鐘">✕</button>
      </div>
    `;

    row.querySelector('.btn-preview-this-alarm').addEventListener('click', async () => {
      if (assistantModal) assistantModal.classList.add('hidden');
      const payload = await apiBridge.triggerAlarm(alarm.id, alarm.mode);
      showWakeupAlarmOverlay(payload);
    });

    row.querySelector('.alarm-toggle-btn').addEventListener('click', async () => {
      const res = await apiBridge.toggleAlarm(alarm.id);
      if (res && res.state) {
        assistantState = res.state;
        renderAssistantAllUI();
      }
    });

    row.querySelector('.todo-del-btn').addEventListener('click', async () => {
      const res = await apiBridge.deleteAlarm(alarm.id);
      if (res && res.state) {
        assistantState = res.state;
        renderAssistantAllUI();
      }
    });

    listEl.appendChild(row);
  });
}

function renderCoupleModesGrid(modes, activeModeId) {
  const gridEl = document.getElementById('couple-modes-grid');
  if (!gridEl) return;
  gridEl.innerHTML = '';

  modes.forEach(m => {
    const titleStr = m.nameZh || m.titleZh || m.titleJa || '戀人模式';
    const card = document.createElement('div');
    card.className = `couple-mode-card ${m.id === activeModeId ? 'active' : ''}`;
    card.innerHTML = `
      <img src="${m.sceneImage || 'assets/pov_photos/pov_20_boyfriend_shirt.webp'}" class="couple-mode-thumb" alt="${escapeHtml(titleStr)}">
      <div class="couple-mode-info">
        <div class="couple-mode-title">${escapeHtml(m.badge)}・${escapeHtml(titleStr)}</div>
        <div class="couple-mode-desc">${escapeHtml(m.descZh || m.description || '')}</div>
      </div>
    `;
    card.addEventListener('click', async () => {
      if (assistantModal) assistantModal.classList.add('hidden');
      await handleSelectCoupleMode(m.id);
    });
    gridEl.appendChild(card);
  });
}

async function handleSelectCoupleMode(modeId) {
  try {
    const res = await apiBridge.setCoupleMode(modeId);
    if (!res) return;
    if (res.state) {
      assistantState = res.state;
      renderAssistantAllUI();
    }
    if (res.memory) {
      memoryState = res.memory;
      updateMemoryAndAffectionUI(memoryState);
    }
    if (res.costumeId) {
      applyCostume(res.costumeId, false);
    }
    const name = currentConfig.userName || 'リンシ';
    const reply = (res.reply || '').replace(/リンシ/g, name);
    showSpeech(reply);

    if (res.sceneImage) {
      const mTitle = res.mode ? (res.mode.nameZh || res.mode.titleZh || '戀人模式') : '戀人模式';
      showBubblePhoto({
        title: `${res.mode ? res.mode.badge : '💞'} ${mTitle}`,
        imageUrl: res.sceneImage,
        caption: reply
      });
    }

    const rect = characterAvatar.getBoundingClientRect();
    createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['💞', '💖', '✨', '🥰']);

    if (currentConfig.voiceMode !== 'mute' && res.voice) {
      const vUrl = res.voice.audioUrl || `assets/audio/${encodeURIComponent(res.voice.category)}/${encodeURIComponent(res.voice.filename)}`;
      playAudioWithLipSync(vUrl, res.voice.fallbackUrl);
    }
  } catch (err) {
    console.error('切換戀人模式失敗:', err);
  }
}

async function handlePartnerMoodCare(moodKey) {
  try {
    const res = await apiBridge.triggerMoodCare(moodKey);
    if (!res) return;
    if (res.memory) {
      memoryState = res.memory;
      updateMemoryAndAffectionUI(memoryState);
    }
    if (res.costumeId) {
      applyCostume(res.costumeId, false);
    }
    const name = currentConfig.userName || 'リンシ';
    const reply = (res.reply || '').replace(/リンシ/g, name);
    showSpeech(reply);

    if (res.sceneImage) {
      showBubblePhoto({
        title: `💞 ${res.label || 'まどかの優しい抱擁'}`,
        imageUrl: res.sceneImage,
        caption: reply
      });
    }

    const rect = characterAvatar.getBoundingClientRect();
    createFloatingEffect(rect.left + rect.width / 2, rect.top + rect.height * 0.35, ['🫂', '💖', '🌸', '✨']);

    if (currentConfig.voiceMode !== 'mute' && res.voice) {
      const vUrl = res.voice.audioUrl || `assets/audio/${encodeURIComponent(res.voice.category)}/${encodeURIComponent(res.voice.filename)}`;
      playAudioWithLipSync(vUrl, res.voice.fallbackUrl);
    }
  } catch (err) {
    console.error('男友心情急救站觸發失敗:', err);
  }
}

function showWakeupAlarmOverlay(payload) {
  if (!payload || !wakeupOverlay) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const timeEl = document.getElementById('wakeup-clock-time');
  const labelEl = document.getElementById('wakeup-alarm-label');
  const imgEl = document.getElementById('wakeup-scene-img');
  const speechEl = document.getElementById('wakeup-dialogue-box') || document.getElementById('wakeup-speech-text');

  if (timeEl) timeEl.textContent = (payload.alarm && payload.alarm.time) || `${hh}:${mm}`;
  if (labelEl) labelEl.textContent = (payload.alarm && payload.alarm.label) || '☀️ 早安晨曦喚醒・まどか叫你起床';
  if (imgEl) imgEl.src = payload.sceneImage || 'assets/pov_photos/pov_13_morning_wakeup.jpg';
  if (typeof playWakeupVideoIfReady === 'function') playWakeupVideoIfReady(Boolean(payload.voice));

  const name = currentConfig.userName || 'リンシ';
  const replyText = (payload.reply || 'おはよう、リンシ！朝よ、早く起きて☀️').replace(/リンシ/g, name);
  if (speechEl) speechEl.innerHTML = escapeHtml(replyText).replace(/\n/g, '<br>');

  if (payload.costumeId) {
    applyCostume(payload.costumeId, false);
  }
  if (payload.memory) {
    memoryState = payload.memory;
    updateMemoryAndAffectionUI(memoryState);
  }

  wakeupOverlay.classList.remove('hidden');

  // 手機震動提示
  try {
    if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 600]);
  } catch (e) {}

  // 系統通知
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`⏰ ${payload.alarm ? payload.alarm.time : `${hh}:${mm}`} まどか早晨喚醒`, {
        body: replyText.split('\n')[0],
        icon: 'assets/icon-192.png'
      });
    }
  } catch (e) {}

  // 播放鶴ひろみ早晨喚醒原聲
  if (currentConfig.voiceMode !== 'mute' && payload.voice) {
    const vUrl = payload.voice.audioUrl || `assets/audio/${encodeURIComponent(payload.voice.category)}/${encodeURIComponent(payload.voice.filename)}`;
    playAudioWithLipSync(vUrl, payload.voice.fallbackUrl);
  }
}

async function checkAlarmsAndReminders() {
  if (!assistantState) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const curTime = `${hh}:${mm}`;
  const todayStr = now.toISOString().slice(0, 10);
  const minuteKey = `${todayStr}_${curTime}`;

  // 1. 檢查賴床 5 分鐘 Snooze 鬧鐘
  if (snoozeUntilTime && snoozeUntilTime === curTime && lastTriggeredAlarmMinute !== `snooze_${minuteKey}`) {
    lastTriggeredAlarmMinute = `snooze_${minuteKey}`;
    snoozeUntilTime = '';
    const payload = await apiBridge.triggerAlarm('', 'tsundere');
    showWakeupAlarmOverlay(payload);
    return;
  }

  // 2. 檢查已啟用的早晨喚醒鬧鐘
  const alarms = assistantState.alarms || [];
  for (const alarm of alarms) {
    if (alarm.enabled && alarm.time === curTime && alarm.lastTriggeredDate !== todayStr && lastTriggeredAlarmMinute !== `${alarm.id}_${minuteKey}`) {
      lastTriggeredAlarmMinute = `${alarm.id}_${minuteKey}`;
      alarm.lastTriggeredDate = todayStr;
      saveOfflineAssistantState(assistantState);
      const payload = await apiBridge.triggerAlarm(alarm.id, alarm.mode);
      showWakeupAlarmOverlay(payload);
      break;
    }
  }

  // 3. 檢查設定了提醒時間的待辦事項 (To-Do Reminders)
  const todos = assistantState.todos || [];
  for (const todo of todos) {
    const todoNotifyKey = `${todo.id}_${todayStr}_${curTime}`;
    if (!todo.completed && todo.reminderTime === curTime && !notifiedTodoKeys.has(todoNotifyKey)) {
      notifiedTodoKeys.add(todoNotifyKey);
      const name = currentConfig.userName || 'リンシ';
      const msg = `ねえ、${name}！⏰ ${curTime} になったわよ。予定していた「${todo.title}」の時間よ、忘れないでね📝\n（吶、${name}！已經 ${curTime} 囉。你排定的「${todo.title}」時間到了，別忘記喔📝）`;
      showSpeech(msg);
      if (todo.sceneImage) {
        showBubblePhoto({
          title: `⏰ 待辦提醒：${todo.title}`,
          imageUrl: todo.sceneImage,
          caption: msg
        });
      }
      try {
        if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(`📝 まどか待辦提醒 (${curTime})`, {
            body: `「${todo.title}」的時間到囉！`,
            icon: 'assets/icon-192.png'
          });
        }
      } catch (e) {}

      if (currentConfig.voiceMode !== 'mute') {
        playAudioWithLipSync('assets/audio/%E6%97%A5%E5%B8%B8/%E6%83%85%E4%BE%B6%E4%BA%92%E5%8B%95(%E6%BA%AB%E6%9F%94).mp3');
      }
      break;
    }
  }
}




// =============================================================
// v22: 🎬 心動劇場 (Live Movie)、🔒 純淨安全模式 (Boss Key) & ✨ 待機微動 (Ambient Live Idle)
// =============================================================
const V22_STORAGE_KEYS = {
  SFW: 'madoka_privacy_sfw',
  AMBIENT: 'madoka_ambient_idle',
  AMBIENT_SCENE: 'madoka_ambient_scene',
  AMBIENT_DELAY: 'madoka_ambient_delay'
};

// 多場景待機微動影片庫（無聲低耗能循環，400KB 級）
const AMBIENT_SCENES = [
  {
    id: 'beach',
    label: '🌊 夏日海灘・微風拂髮微笑',
    shortLabel: '夏日海灘',
    videoUrl: 'assets/videos/ambient_beach_idle.mp4'
  },
  {
    id: 'morning_kitchen',
    label: '☀️ 清晨廚房・陽光伸懶腰',
    shortLabel: '清晨廚房',
    videoUrl: 'assets/videos/ambient_morning_kitchen.mp4'
  },
  {
    id: 'school_street',
    label: '🏫 放學街角・夕陽水手服',
    shortLabel: '放學街角',
    videoUrl: 'assets/videos/ambient_school_street.mp4'
  },
  {
    id: 'swing_night',
    label: '🌙 夜色公園・鞦韆輕搖凝視',
    shortLabel: '公園鞦韆',
    videoUrl: 'assets/videos/ambient_swing_night.mp4'
  },
  {
    id: 'starry_sailor',
    label: '✨ 璀璨星空・水手服深情凝望',
    shortLabel: '星空水手服',
    videoUrl: 'assets/videos/ambient_starry_sailor.mp4'
  },
  {
    id: 'night_sweater',
    label: '🕯️ 深夜床邊・露肩針織毛衣陪伴',
    shortLabel: '深夜針織',
    videoUrl: 'assets/videos/ambient_night_sweater.mp4'
  }
];

// 淘汰同質性過高的連拍重複圖（保留每組代表作）與含 AI 亂碼文字圖
const DEPRECATED_DUPLICATE_POV_IDS = new Set([
  'pov_04_popsicle_2',
  'pov_05_popsicle_3',
  'pov_08_turn_back_2',
  'pov_09_turn_back_3',
  'pov_13_morning_wakeup',
  'pov_15_red_strawhat_close',
  'pov_17_fireworks_handhold',
  'pov_33_piano_night'
]);

// 將原本較親密的造型移入「🌙 深夜私密」分級
const PROMOTED_INTIMATE_POV_IDS = new Set([
  'pov_20_boyfriend_shirt',
  'pov_23_moon_bunny_heart'
]);

const LIVE_MOVIES = [
  {
    id: 'movie_morning_wakeup',
    titleZh: '清晨廚房的早安伸懶腰',
    titleJa: '朝のキッチン・おはよう',
    videoUrl: 'assets/videos/movie_morning_wakeup.mp4',
    posterUrl: 'assets/videos/movie_morning_wakeup.webp',
    unlockLevel: 1,
    intimate: false,
    costumeId: 'home',
    subJa: 'ふぁあ……おはよう、リンシ。よく眠れた？',
    subZh: '呼啊……早安，リンシ。昨晚睡得好嗎？'
  },
  {
    id: 'movie_swing_night',
    titleZh: '夜色公園的鞦韆約會',
    titleJa: '夜の公園・ブランコデート',
    videoUrl: 'assets/videos/movie_swing_night.mp4',
    posterUrl: 'assets/videos/movie_swing_night.webp',
    unlockLevel: 1,
    intimate: false,
    costumeId: 'date',
    subJa: 'ねえ……後ろから押してよ。もっと高くまで！',
    subZh: '吶……從後面推我嘛。再推高一點點！'
  },
  {
    id: 'movie_school_street',
    titleZh: '放學後街角的心動回應',
    titleJa: '放課後の街角・大好きの返事',
    videoUrl: 'assets/videos/movie_school_street.mp4',
    posterUrl: 'assets/videos/movie_school_street.webp',
    unlockLevel: 2,
    intimate: false,
    costumeId: 'uniform',
    subJa: 'えっ……私のことが好きなの？うん、私も好きだよ。',
    subZh: '咦……你喜歡我嗎？嗯，我也喜歡你喔。'
  },
  {
    id: 'movie_starry_sailor',
    titleZh: '星空下的水手服告白',
    titleJa: '星空の下の告白',
    videoUrl: 'assets/videos/movie_starry_sailor.mp4',
    posterUrl: 'assets/videos/movie_starry_sailor.webp',
    unlockLevel: 2,
    intimate: false,
    costumeId: 'uniform',
    subJa: 'ずっと言いたかったんだ。あなたのことが好き。本当だよ。',
    subZh: '一直好想告訴你……我喜歡你，是真的喔。'
  },
  {
    id: 'movie_night_sweater',
    titleZh: '深夜床邊的露肩針織輕語',
    titleJa: '深夜のベッドサイド・甘い微笑み',
    videoUrl: 'assets/videos/movie_night_sweater.mp4',
    posterUrl: 'assets/videos/movie_night_sweater.webp',
    unlockLevel: 3,
    intimate: false,
    costumeId: 'home',
    subJa: '今夜はもう少しだけ、私のそばにいてくれる……？',
    subZh: '今晚……可以再多陪在我身邊一下下嗎？'
  },
  {
    id: 'movie_beach_confess',
    titleZh: '夕陽海邊的羞澀告白',
    titleJa: '夕暮れの海辺・照れながらの告白',
    videoUrl: 'assets/videos/movie_beach_confess.mp4',
    posterUrl: 'assets/videos/movie_beach_confess.webp',
    unlockLevel: 3,
    intimate: false,
    costumeId: 'beach',
    subJa: 'あのね、これだけは伝えたくて……あなたのことが、好きですね。',
    subZh: '那個啊，只有這件事想親口告訴你……我喜歡你喔。'
  },
  {
    id: 'movie_morning_close',
    titleZh: '晨光細肩帶的親密撒嬌',
    titleJa: '朝のベッド・近すぎる距離',
    videoUrl: 'assets/videos/movie_morning_close.mp4',
    posterUrl: 'assets/videos/movie_morning_close.webp',
    unlockLevel: 4,
    intimate: true,
    costumeId: 'boyfriend_shirt',
    subJa: 'ねえ、近い……近いよ……ばか。',
    subZh: '吶，好近……太近了啦……笨蛋。'
  }
];

const NEW_POV_PHOTOS = [
  {
    id: 'pov_25_night_street',
    titleZh: '深夜街頭的高領毛衣回眸',
    image: 'assets/pov_photos/pov_25_night_street.webp',
    captionJa: '夜の風がちょっと冷たいね……リンシ、もう少し近くを歩こ？',
    captionZh: '晚風有點涼呢……リンシ，走靠近我一點好嗎？',
    tts: '夜の風がちょっと冷たいね。リンシ、もう少し近くを歩こ？',
    intimate: false
  },
  {
    id: 'pov_26_date_guardrail',
    titleZh: '夜色街道護欄旁的約會凝視',
    image: 'assets/pov_photos/pov_26_date_guardrail.webp',
    captionJa: 'ネオンより、今はリンシの顔ばかり見ちゃうな……ふふっ。',
    captionZh: '比起街上的霓虹燈，現在視線只想看著リンシ呢……呵呵。',
    tts: 'ネオンより、今はリンシの顔ばかり見ちゃうな。',
    intimate: false
  },
  {
    id: 'pov_27_night_denim',
    titleZh: '深夜路燈下的街頭酷甜穿搭',
    image: 'assets/pov_photos/pov_27_night_denim.webp',
    captionJa: 'たまにはこういうクールな私服も似合うでしょう？帰りにコーヒー寄ってこっか。',
    captionZh: '偶爾穿這種帥氣一點的便服也很適合吧？回去前順道去喝杯咖啡吧。',
    tts: 'たまにはこういうクールな私服も似合うでしょう？',
    intimate: false
  },
  {
    id: 'pov_28_night_cardigan_wink',
    titleZh: '窗邊針織開襟的慵懶眨眼',
    image: 'assets/pov_photos/pov_28_night_cardigan_wink.webp',
    captionJa: 'んー……まだ眠くないよ？リンシと二人きりの夜だもん😉',
    captionZh: '嗯……還不想睡啦！畢竟是跟リンシ兩人獨處的夜晚嘛😉',
    tts: 'んー、まだ眠くないよ？リンシと二人きりの夜だもん。',
    intimate: true
  },
  {
    id: 'pov_29_night_police',
    titleZh: '深夜沙發的俏皮女警逮捕令',
    image: 'assets/pov_photos/pov_29_night_police.webp',
    captionJa: 'はい、リンシを逮捕します！罪状は「私をドキドキさせすぎ罪」よ？💖',
    captionZh: '好，現在要逮捕リンシ囉！罪名是「害人家心跳加速過頭罪」喔？💖',
    tts: 'はい、リンシを逮捕します！罪状は、私をドキドキさせすぎ罪よ？',
    intimate: true
  },
  {
    id: 'pov_30_night_lace_bed',
    titleZh: '銀色絲綢床單的純白秘密',
    image: 'assets/pov_photos/pov_30_night_lace_bed.webp',
    captionJa: 'これは……リンシだけにしか見せない特別なんだから、ちゃんと覚えててね💖',
    captionZh: '這可是……只給リンシ一個人看的特別模樣，要好好記在心裡喔💖',
    tts: 'これは、リンシだけにしか見せない特別なんだから、ちゃんと覚えててね。',
    intimate: true
  },
  // v48 新增 SFW 多元約會與音樂情境（不重複主題）
  {
    id: 'pov_32_park_grass_hug',
    titleZh: '綠蔭草地・午後陽光膝枕依偎',
    image: 'assets/pov_photos/pov_32_park_grass_hug.webp',
    captionJa: '木漏れ日があったかいね……このまま、もう少しだけ甘えてもいい？',
    captionZh: '樹影間的陽光真溫暖呢……就這樣再讓我撒嬌一下下，可以嗎？',
    tts: '木漏れ日があったかいね。このまま、もう少しだけ甘えてもいい？',
    intimate: false
  },
  {
    id: 'pov_34_autumn_feast',
    titleZh: '秋日燭光・紅酒微醺紀念晚餐',
    image: 'assets/pov_photos/pov_34_autumn_feast.webp',
    captionJa: '今夜は特別なディナーを用意したの。さあ、私と乾杯しましょ？🍷',
    captionZh: '今晚準備了特別的燭光晚餐喔。來，跟我乾杯吧？🍷',
    tts: '今夜は特別なディナーを用意したの。さあ、私と乾杯しましょ？',
    intimate: false
  },
  {
    id: 'pov_39_riverside_sax_night',
    titleZh: '港灣夜色・河畔金色薩克斯獨奏',
    image: 'assets/pov_photos/pov_39_riverside_sax_night.webp',
    captionJa: '夜景をバックに、あなたのためだけに一曲吹くね……聴いてくれる？🎷',
    captionZh: '以港灣夜景為背景，只為你一個人吹奏一曲喔……要聽嗎？🎷',
    tts: '夜景をバックに、あなたのためだけに一曲吹くね。聴いてくれる？',
    intimate: false
  },
  {
    id: 'pov_40_studio_piano',
    titleZh: '錄音室約會・深夜鋼琴彈唱時光',
    image: 'assets/pov_photos/pov_40_studio_piano.webp',
    captionJa: '次の新曲、一番最初にリンシに聴かせたいの。隣に座って？🎹',
    captionZh: '下一首新曲，最想第一個彈給リンシ聽。坐到我旁邊吧？🎹',
    tts: '次の新曲、一番最初にリンシに聴かせたいの。隣に座って？',
    intimate: false
  },
  {
    id: 'pov_41_polkadot_lounge',
    titleZh: '夜色陽台・圓點洋裝的翡翠凝眸',
    image: 'assets/pov_photos/pov_41_polkadot_lounge.webp',
    captionJa: 'ふふっ……そんなに見つめたら、恋の駆け引きに負けちゃうわよ？',
    captionZh: '呵呵……被你這樣直勾勾看著，人家都要在戀愛攻防戰裡認輸囉？',
    tts: 'ふふっ、そんなに見つめたら、負けちゃうわよ？',
    intimate: false
  },
  // v48 擴充「🌙 深夜私密」全新場景寫真
  {
    id: 'pov_35_blue_bedroom_ribbon',
    titleZh: '湛藍臥室・緞帶薄紗睡裙的輕語',
    image: 'assets/pov_photos/pov_35_blue_bedroom_ribbon.webp',
    captionJa: '寝る前の秘密の時間……今日はまだ、おやすみは言わないわよ？🌙',
    captionZh: '睡前的秘密時間……今晚我還不想說晚安喔？🌙',
    tts: '寝る前の秘密の時間。今日はまだ、おやすみは言わないわよ？',
    intimate: true
  },
  {
    id: 'pov_36_bath_towel_hair',
    titleZh: '出浴時分・披浴巾輕挽長髮的瞬間',
    image: 'assets/pov_photos/pov_36_bath_towel_hair.webp',
    captionJa: 'あっ、まだ着替えてる途中なんだから……見すぎよ、リンシ。',
    captionZh: '啊、人家還在換衣服呢……看太久了啦，リンシ。',
    tts: 'あっ、まだ着替えてる途中なんだから。見すぎよ、リンシ。',
    intimate: true
  },
  {
    id: 'pov_37_curtain_silhouette',
    titleZh: '晨曦窗簾・薄襯衫微透的逆光剪影',
    image: 'assets/pov_photos/pov_37_curtain_silhouette.webp',
    captionJa: '朝の光が眩しいね……ねぇ、後ろから抱きしめてくれない？',
    captionZh: '早晨的光線好耀眼呢……吶，不從背後抱緊我嗎？',
    tts: '朝の光が眩しいね。ねぇ、後ろから抱きしめてくれない？',
    intimate: true
  },
  {
    id: 'pov_38_sofa_lace_cosplay',
    titleZh: '古典皮沙發・蕾絲女僕帽的俏皮誘惑',
    image: 'assets/pov_photos/pov_38_sofa_lace_cosplay.webp',
    captionJa: 'ご主人様……今夜だけのお給仕、ちゃんと堪能していってね？💖',
    captionZh: '主人……僅限今晚的特別服侍，要好好享受喔？💖',
    tts: 'ご主人様、今夜だけのお給仕、ちゃんと堪能してね？',
    intimate: true
  },
  {
    id: 'pov_42_skyline_black_lace',
    titleZh: '摩天夜景・半褪襯衫與黑蕾絲回眸',
    image: 'assets/pov_photos/pov_42_skyline_black_lace.webp',
    captionJa: '街の明かりより、今はあなたの手の温度の方が欲しいの……こっちに来て。',
    captionZh: '比起窗外的都市燈火，現在我更想要你掌心的溫度……過來這邊吧。',
    tts: '今はあなたの手の温度の方が欲しいの。こっちに来て。',
    intimate: true
  },
  {
    id: 'pov_43_sheer_curtain_night',
    titleZh: '夜色薄紗・輕掀白紗的純淨低語',
    image: 'assets/pov_photos/pov_43_sheer_curtain_night.webp',
    captionJa: 'カーテンの向こうには、二人だけの世界……今夜は私だけを見ててね。',
    captionZh: '紗簾的這一側，是只屬於我們兩人的世界……今晚只准看著我喔。',
    tts: '今夜は私だけを見ててね。二人だけの世界よ。',
    intimate: true
  },
  {
    id: 'pov_44_vanity_mirror_lipstick',
    titleZh: '暖光梳妝鏡・裹浴巾補妝的鏡中對視',
    image: 'assets/pov_photos/pov_44_vanity_mirror_lipstick.webp',
    captionJa: 'この口紅の色、どうかな？……あとで消えちゃうかもしれないけどね💋',
    captionZh: '這個唇膏顏色好不好看？……雖然待會兒可能會被親掉就是了💋',
    tts: 'この口紅の色、どうかな？あとで消えちゃうかもしれないけどね。',
    intimate: true
  }
];

let activePovTab = 'gallery';
let currentLiveMovie = null;
let ambientIdleTimer = null;
let isAmbientIdlePlaying = false;
const SFW_BLOCKED_COSTUMES = new Set(['night', 'bikini', 'bunny', 'maid_witch']);

function isSfwMode() {
  return localStorage.getItem(V22_STORAGE_KEYS.SFW) === '1';
}

function isAmbientIdleEnabled() {
  return localStorage.getItem(V22_STORAGE_KEYS.AMBIENT) !== '0';
}

let lastAmbientSceneIdx = -1;

function getCurrentAffectionLevel() {
  try {
    if (memoryState && memoryState.levelInfo && typeof memoryState.levelInfo.level === 'number') {
      return memoryState.levelInfo.level;
    }
    const score = (memoryState && typeof memoryState.affectionScore === 'number')
      ? memoryState.affectionScore
      : ((memoryState && typeof memoryState.affection === 'number') ? memoryState.affection : 68);
    if (typeof getAffectionLevelInfo === 'function') {
      return getAffectionLevelInfo(score).level || 1;
    }
    const stage = AFFECTION_STAGES.find(s => score >= s.min && score <= s.max) || AFFECTION_STAGES[0];
    return stage.level || 1;
  } catch (e) {
    return 1;
  }
}

function normalizePovItem(p) {
  const titleStr = p.title || p.titleZh || p.titleJa || '情侶 POV 自拍';
  const imgUrl = p.imageUrl || p.image;
  const cap = p.caption || ((p.captionJa && p.captionZh) ? `${p.captionJa}\n（${p.captionZh}）` : (p.captionJa || p.captionZh || ''));
  return {
    ...p,
    title: titleStr,
    imageUrl: imgUrl,
    caption: cap,
    intimate: Boolean(p.intimate || PROMOTED_INTIMATE_POV_IDS.has(p.id))
  };
}

function getMergedPovPhotos(customBase = null) {
  const base = Array.isArray(customBase) ? customBase : ((povData && Array.isArray(povData.photos)) ? povData.photos : []);
  const byId = new Map();
  base.forEach(p => {
    if (!p || !p.id || DEPRECATED_DUPLICATE_POV_IDS.has(p.id)) return;
    byId.set(p.id, normalizePovItem(p));
  });
  NEW_POV_PHOTOS.forEach(np => {
    if (!np || !np.id || DEPRECATED_DUPLICATE_POV_IDS.has(np.id)) return;
    const prev = byId.get(np.id);
    byId.set(np.id, normalizePovItem(prev ? { ...prev, ...np } : np));
  });
  return Array.from(byId.values());
}

function getAmbientSceneMode() {
  return localStorage.getItem(V22_STORAGE_KEYS.AMBIENT_SCENE) || 'auto_time';
}

function getAmbientIdleDelayMs() {
  const sec = parseInt(localStorage.getItem(V22_STORAGE_KEYS.AMBIENT_DELAY) || '15', 10);
  if (sec === 5 || sec === 15 || sec === 30) return sec * 1000;
  return 15000;
}

function resolveAmbientScene(overrideMode = null) {
  const mode = overrideMode || getAmbientSceneMode();
  if (mode === 'random') {
    let idx = Math.floor(Math.random() * AMBIENT_SCENES.length);
    if (AMBIENT_SCENES.length > 1 && idx === lastAmbientSceneIdx) {
      idx = (idx + 1) % AMBIENT_SCENES.length;
    }
    lastAmbientSceneIdx = idx;
    return AMBIENT_SCENES[idx];
  }
  if (mode === 'auto_time') {
    const h = new Date().getHours();
    let targetId = 'beach';
    if (h >= 5 && h < 10) targetId = 'morning_kitchen';
    else if (h >= 10 && h < 16) targetId = 'beach';
    else if (h >= 16 && h < 19) targetId = 'school_street';
    else if (h >= 19 && h < 22) targetId = (h % 2 === 0) ? 'swing_night' : 'starry_sailor';
    else targetId = 'night_sweater';
    return AMBIENT_SCENES.find(s => s.id === targetId) || AMBIENT_SCENES[0];
  }
  return AMBIENT_SCENES.find(s => s.id === mode) || AMBIENT_SCENES[0];
}

function setSfwMode(enabled, silent = false) {
  localStorage.setItem(V22_STORAGE_KEYS.SFW, enabled ? '1' : '0');
  document.body.classList.toggle('sfw-mode', enabled);
  const btn = document.getElementById('btn-privacy-mode');
  if (btn) {
    btn.classList.toggle('sfw-active', enabled);
    btn.title = enabled
      ? '純淨安全模式已開啟（點擊恢復完整模式）'
      : '一鍵純淨安全模式 (Boss Key / 隱藏私密內容)';
  }
  const chk = document.getElementById('cfg-sfw-mode');
  if (chk) chk.checked = enabled;

  if (enabled) {
    if (currentLiveMovie && currentLiveMovie.intimate) {
      stopLiveMovie();
    }
    if (currentConfig && SFW_BLOCKED_COSTUMES.has(currentConfig.currentCostume)) {
      applyCostume('work_ol', false);
    }
    if (!silent) {
      showSpeech('🔒 純淨安全模式已開啟（Boss Key）：已切換為秘書造型並隱藏深夜私密內容。');
    }
  } else if (!silent) {
    showSpeech('✨ 已解除純淨安全模式，完整寫真與心動劇場已恢復顯示。');
  }

  if (povModal && !povModal.classList.contains('hidden')) {
    renderPovGalleryAndPromptsV22();
  }
}

function syncV22SettingsToUI() {
  const chkSfw = document.getElementById('cfg-sfw-mode');
  const chkAmb = document.getElementById('cfg-ambient-idle');
  const selScene = document.getElementById('cfg-ambient-scene');
  const selDelay = document.getElementById('cfg-ambient-delay');
  const box = document.getElementById('ambient-settings-box');
  if (chkSfw) chkSfw.checked = isSfwMode();
  if (chkAmb) chkAmb.checked = isAmbientIdleEnabled();
  if (selScene) selScene.value = getAmbientSceneMode();
  if (selDelay) selDelay.value = String(Math.round(getAmbientIdleDelayMs() / 1000));
  if (box) box.style.opacity = isAmbientIdleEnabled() ? '1' : '0.45';
}

function saveV22SettingsFromUI() {
  const chkSfw = document.getElementById('cfg-sfw-mode');
  const chkAmb = document.getElementById('cfg-ambient-idle');
  const selScene = document.getElementById('cfg-ambient-scene');
  const selDelay = document.getElementById('cfg-ambient-delay');
  if (chkSfw) setSfwMode(chkSfw.checked, true);
  if (selScene) localStorage.setItem(V22_STORAGE_KEYS.AMBIENT_SCENE, selScene.value || 'auto_time');
  if (selDelay) localStorage.setItem(V22_STORAGE_KEYS.AMBIENT_DELAY, selDelay.value || '15');
  if (chkAmb) {
    localStorage.setItem(V22_STORAGE_KEYS.AMBIENT, chkAmb.checked ? '1' : '0');
    if (!chkAmb.checked) stopAmbientIdle();
    else resetAmbientIdleTimer();
  }
}

function startAmbientIdle(isManualPreview = false) {
  const curCostumeObj = COSTUMES.find(c => c.id === (currentConfig && currentConfig.currentCostume));
  const isDynamicCostume = (currentConfig && currentConfig.currentCostume === 'work_ol')
    || (curCostumeObj && curCostumeObj.videoIdle);
  if (!isManualPreview && isDynamicCostume) { stopAmbientIdle(); return; }
  if (!isManualPreview && (!isAmbientIdleEnabled() || currentLiveMovie || isSaxPerforming)) return;
  if (!isManualPreview) {
    const anyModalOpen = document.querySelector('.modal-overlay:not(.hidden)');
    if (anyModalOpen) return;
  }

  const vid = document.getElementById('ambient-idle-video');
  const pill = document.getElementById('live-ambient-pill');
  if (!vid) return;

  const selSceneEl = document.getElementById('cfg-ambient-scene');
  const overrideMode = isManualPreview && selSceneEl ? selSceneEl.value : null;
  const scene = resolveAmbientScene(overrideMode);
  if (vid.getAttribute('src') !== scene.videoUrl) {
    vid.src = scene.videoUrl;
  }
  vid.muted = true;
  vid.loop = true;
  vid.preload = 'auto';
  vid.currentTime = 0;
  vid.classList.remove('hidden');
  vid.classList.add('active');
  if (isManualPreview) {
    document.body.classList.add('ambient-previewing');
  }
  if (pill) {
    pill.textContent = `✨ Live · ${scene.shortLabel}`;
    pill.classList.remove('hidden');
  }
  isAmbientIdlePlaying = true;
  vid.play().catch(() => {
    stopAmbientIdle();
  });
}

function stopAmbientIdle() {
  document.body.classList.remove('ambient-previewing');
  const vid = document.getElementById('ambient-idle-video');
  const pill = document.getElementById('live-ambient-pill');
  if (vid) {
    try { vid.pause(); } catch (e) {}
    vid.classList.remove('active');
    vid.classList.add('hidden');
  }
  if (pill) pill.classList.add('hidden');
  isAmbientIdlePlaying = false;
}

function resetAmbientIdleTimer() {
  stopAmbientIdle();
  if (ambientIdleTimer) clearTimeout(ambientIdleTimer);
  const curCostumeObj = COSTUMES.find(c => c.id === (currentConfig && currentConfig.currentCostume));
  if ((currentConfig && currentConfig.currentCostume === 'work_ol') || (curCostumeObj && curCostumeObj.videoIdle)) return;
  if (!isAmbientIdleEnabled()) return;
  ambientIdleTimer = setTimeout(() => {
    startAmbientIdle(false);
  }, getAmbientIdleDelayMs());
}

function playLiveMovie(movie) {
  if (!movie) return;
  if (movie.intimate && isSfwMode()) {
    showSpeech('🔒 目前為純淨安全模式，此心動影片已暫時隱藏。');
    return;
  }
  const lv = getCurrentAffectionLevel();
  if (lv < (movie.unlockLevel || 1)) {
    showSpeech(`🔒 需要好感度 Lv.${movie.unlockLevel} 才能解鎖《${movie.titleZh}》（目前 Lv.${lv}）`);
    return;
  }

  stopAmbientIdle();
  stopSaxPerformance(false);
  stopLipSync();
  if (persistentVoiceAudio) persistentVoiceAudio.pause();
  const stateVid = document.getElementById('state-video');
  if (stateVid && !stateVid.paused) {
    try { stateVid.pause(); } catch (e) {}
  }

  const vid = document.getElementById('live-video-layer');
  const ctrls = document.getElementById('live-video-controls');
  if (!vid) return;

  currentLiveMovie = movie;
  if (typeof duckBgm === 'function') duckBgm(true);

  const name = (currentConfig && currentConfig.userName) || 'リンシ';
  const subJa = (movie.subJa || '').replace(/リンシ/g, name);
  const subZh = (movie.subZh || '').replace(/リンシ/g, name);
  showSpeech(`🎬 ${movie.titleZh}\n${subJa}\n（${subZh}）`);

  vid.src = movie.videoUrl;
  vid.muted = (currentConfig && currentConfig.voiceMode === 'mute');
  vid.volume = (currentConfig && typeof currentConfig.volume === 'number') ? currentConfig.volume : 0.85;
  vid.currentTime = 0;
  vid.classList.remove('hidden');
  vid.classList.add('active');
  if (ctrls) ctrls.classList.remove('hidden');

  vid.onended = () => {
    stopLiveMovie();
  };
  vid.play().catch(() => {
    vid.muted = true;
    vid.play().catch(() => stopLiveMovie());
  });
}

function stopLiveMovie() {
  const vid = document.getElementById('live-video-layer');
  const ctrls = document.getElementById('live-video-controls');
  if (vid) {
    vid.pause();
    vid.classList.remove('active');
    vid.classList.add('hidden');
  }
  if (ctrls) ctrls.classList.add('hidden');
  currentLiveMovie = null;
  if (typeof duckBgm === 'function') duckBgm(false);
  const stateVid = document.getElementById('state-video');
  const curCostumeObj = COSTUMES.find(c => c.id === (currentConfig && currentConfig.currentCostume));
  if (stateVid && curCostumeObj && curCostumeObj.videoIdle) {
    stateVid.muted = !curCostumeObj.videoSound;
    stateVid.play().catch(() => { stateVid.muted = true; stateVid.play().catch(() => {}); });
  }
  resetAmbientIdleTimer();
}

function playWakeupVideoIfReady(hasVoiceAudio) {
  const vid = document.getElementById('wakeup-scene-video');
  const img = document.getElementById('wakeup-scene-img');
  if (!vid || isSfwMode()) {
    if (img) img.classList.remove('hidden');
    if (vid) vid.classList.add('hidden');
    return;
  }
  vid.src = 'assets/videos/movie_morning_wakeup.mp4';
  vid.muted = Boolean(hasVoiceAudio) || (currentConfig && currentConfig.voiceMode === 'mute');
  vid.loop = true;
  vid.currentTime = 0;
  vid.classList.remove('hidden');
  if (img) img.classList.add('hidden');
  vid.play().catch(() => {
    vid.classList.add('hidden');
    if (img) img.classList.remove('hidden');
  });
}

function stopWakeupVideo() {
  const vid = document.getElementById('wakeup-scene-video');
  const img = document.getElementById('wakeup-scene-img');
  if (vid) {
    vid.pause();
    vid.classList.add('hidden');
  }
  if (img) img.classList.remove('hidden');
}

function renderPovGalleryAndPromptsV22() {
  const galleryGrid = document.getElementById('pov-gallery-grid');
  const banner = document.getElementById('pov-intimate-banner');
  if (!galleryGrid) return;
  galleryGrid.innerHTML = '';
  if (banner) {
    banner.classList.add('hidden');
    banner.textContent = '';
  }

  const allPhotos = getMergedPovPhotos();
  const sfw = isSfwMode();
  const lv = getCurrentAffectionLevel();

  const sfwPhotos = allPhotos.filter(p => !p.intimate);
  const intimatePhotos = allPhotos.filter(p => p.intimate);
  const visibleMovies = LIVE_MOVIES.filter(m => !(sfw && m.intimate));

  // 動態更新分頁按鈕上的數量顯示
  const tabGallery = document.querySelector('.pov-tab-btn[data-povtab="gallery"]');
  const tabMovies = document.querySelector('.pov-tab-btn[data-povtab="movies"]');
  const tabIntimate = document.querySelector('.pov-tab-btn[data-povtab="intimate"]');
  if (tabGallery) tabGallery.textContent = `📸 情侶寫真 (${sfwPhotos.length})`;
  if (tabMovies) tabMovies.textContent = `🎬 心動劇場 (${visibleMovies.length})`;
  if (tabIntimate) tabIntimate.textContent = sfw ? '🌙 深夜私密 (已隱藏)' : `🌙 深夜私密 (${intimatePhotos.length})`;

  if (activePovTab === 'movies') {
    visibleMovies.forEach(movie => {
      const locked = lv < (movie.unlockLevel || 1);
      const card = document.createElement('div');
      card.className = `movie-card${locked ? ' locked' : ''}`;
      card.innerHTML = `
        <img src="${movie.posterUrl}" alt="${escapeHtml(movie.titleZh)}" loading="lazy">
        <span class="movie-lv-badge">${locked ? `🔒 Lv.${movie.unlockLevel}` : `▶ Lv.${movie.unlockLevel}`}</span>
        <button class="movie-play-btn" type="button" aria-label="播放 ${escapeHtml(movie.titleZh)}">▶</button>
        <div class="movie-sub-preview">${escapeHtml(movie.titleZh)}</div>
      `;
      card.addEventListener('click', () => {
        if (locked) {
          showSpeech(`🔒 好感度達 Lv.${movie.unlockLevel} 即可解鎖《${movie.titleZh}》（目前 Lv.${lv}）`);
          return;
        }
        if (povModal) povModal.classList.add('hidden');
        playLiveMovie(movie);
      });
      galleryGrid.appendChild(card);
    });
    return;
  }

  if (activePovTab === 'intimate') {
    if (sfw) {
      if (banner) {
        banner.classList.remove('hidden');
        banner.textContent = '🔒 目前已開啟純淨安全模式 (Boss Key)，深夜私密寫真已隱藏。請點擊頂部盾牌按鈕或於設定關閉後再瀏覽。';
      }
      return;
    }
    if (lv < 3 && banner) {
      banner.classList.remove('hidden');
      banner.textContent = `🌙 深夜私密寫真需好感度 Lv.3（戀人未滿的曖昧）以上解鎖，目前為 Lv.${lv}。多跟まどか聊天互動吧！`;
    }
    intimatePhotos.forEach(photo => {
      const locked = lv < 3;
      const titleStr = photo.title || photo.titleZh || '深夜私密寫真';
      const imgUrl = photo.imageUrl || photo.image;
      const card = document.createElement('div');
      if (locked) {
        card.className = 'movie-card locked';
        card.innerHTML = `
          <img src="${imgUrl}" alt="${escapeHtml(titleStr)}" loading="lazy">
          <span class="movie-lv-badge">🔒 Lv.3</span>
          <div class="movie-sub-preview">${escapeHtml(titleStr)}</div>
        `;
      } else {
        card.className = 'pov-card';
        card.innerHTML = `
          <img src="${imgUrl}" alt="${escapeHtml(titleStr)}" loading="lazy">
          <div class="pov-card-body">
            <div class="pov-card-title">🌙 ${escapeHtml(titleStr)}</div>
            <div class="pov-card-btns">
              <button class="btn-pov-zoom">🔍 放大欣賞</button>
              <button class="btn-pov-send">💬 發送互動</button>
            </div>
          </div>
        `;
        card.querySelector('img').addEventListener('click', () => openPhotoLightbox(photo));
        card.querySelector('.btn-pov-zoom').addEventListener('click', () => openPhotoLightbox(photo));
        card.querySelector('.btn-pov-send').addEventListener('click', () => {
          if (povModal) povModal.classList.add('hidden');
          deliverPovPhotoToChat(photo);
        });
      }
      galleryGrid.appendChild(card);
    });
    return;
  }

  // Default: 'gallery' (SFW 情侶寫真)
  sfwPhotos.forEach(photo => {
    const card = document.createElement('div');
    card.className = 'pov-card';
    const titleStr = photo.title || photo.titleZh || photo.titleJa || '情侶 POV 自拍';
    const imgUrl = photo.imageUrl || photo.image;
    card.innerHTML = `
      <img src="${imgUrl}" alt="${escapeHtml(titleStr)}" loading="lazy">
      <div class="pov-card-body">
        <div class="pov-card-title">${escapeHtml(titleStr)}</div>
        <div class="pov-card-btns">
          <button class="btn-pov-zoom">🔍 放大欣賞</button>
          <button class="btn-pov-send">💬 發送互動</button>
        </div>
      </div>
    `;
    card.querySelector('img').addEventListener('click', () => openPhotoLightbox(photo));
    card.querySelector('.btn-pov-zoom').addEventListener('click', () => openPhotoLightbox(photo));
    card.querySelector('.btn-pov-send').addEventListener('click', () => {
      if (povModal) povModal.classList.add('hidden');
      deliverPovPhotoToChat(photo);
    });
    galleryGrid.appendChild(card);
  });
}

function initV22Features() {
  // 1. Boss Key / SFW Privacy Mode
  setSfwMode(isSfwMode(), true);
  syncV22SettingsToUI();

  const btnPrivacy = document.getElementById('btn-privacy-mode');
  if (btnPrivacy) {
    btnPrivacy.addEventListener('click', () => {
      setSfwMode(!isSfwMode(), false);
    });
  }

  // 2. POV Modal 3-Tab Switching
  document.querySelectorAll('.pov-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pov-tab-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      activePovTab = btn.getAttribute('data-povtab') || 'gallery';
      renderPovGalleryAndPromptsV22();
    });
  });

  // 3. Live Movie Controls
  const btnStopLive = document.getElementById('btn-stop-live-video');
  const btnReplayLive = document.getElementById('btn-replay-live-video');
  if (btnStopLive) btnStopLive.addEventListener('click', (e) => { e.stopPropagation(); stopLiveMovie(); });
  if (btnReplayLive) {
    btnReplayLive.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentLiveMovie) playLiveMovie(currentLiveMovie);
    });
  }

  // 4. Wakeup video cleanup on dismiss/snooze
  const btnDismiss = document.getElementById('btn-wakeup-dismiss');
  const btnSnooze = document.getElementById('btn-wakeup-snooze');
  if (btnDismiss) btnDismiss.addEventListener('click', stopWakeupVideo);
  if (btnSnooze) btnSnooze.addEventListener('click', stopWakeupVideo);

  // 5. Ambient Idle Listeners & Preview Button
  const chkAmb = document.getElementById('cfg-ambient-idle');
  if (chkAmb) {
    chkAmb.addEventListener('change', () => {
      const box = document.getElementById('ambient-settings-box');
      if (box) box.style.opacity = chkAmb.checked ? '1' : '0.45';
    });
  }
  const btnPreviewAmb = document.getElementById('btn-preview-ambient');
  if (btnPreviewAmb) {
    btnPreviewAmb.addEventListener('click', (e) => {
      e.stopPropagation();
      const selScene = document.getElementById('cfg-ambient-scene');
      const selDelay = document.getElementById('cfg-ambient-delay');
      if (selScene) localStorage.setItem(V22_STORAGE_KEYS.AMBIENT_SCENE, selScene.value || 'auto_time');
      if (selDelay) localStorage.setItem(V22_STORAGE_KEYS.AMBIENT_DELAY, selDelay.value || '15');
      if (chkAmb) {
        chkAmb.checked = true;
        localStorage.setItem(V22_STORAGE_KEYS.AMBIENT, '1');
      }
      if (settingsModal) settingsModal.classList.add('hidden');
      startAmbientIdle(true);
    });
  }
  ['pointerdown', 'keydown', 'input', 'focus'].forEach(evt => {
    document.addEventListener(evt, resetAmbientIdleTimer, { passive: true });
  });
  resetAmbientIdleTimer();
}

// v61 視覺視口與手機鍵盤高度鎖定（防止 Chrome / Safari 聚焦輸入框時自動放大與橫向偏移，並保持動態人物可見）
var _maxVh = 0;
var _inputFocused = false;
function isTextEntryEl(el) {
  if (!el || !el.tagName) return false;
  var tag = el.tagName.toUpperCase();
  if (tag === 'TEXTAREA') return true;
  if (tag !== 'INPUT') return false;
  var t = (el.type || 'text').toLowerCase();
  return ['text', 'search', 'email', 'url', 'tel', 'password', 'number'].indexOf(t) !== -1;
}
function fitAppScale() {
  var vv = window.visualViewport;
  var vh = vv ? vv.height : window.innerHeight;
  var vTop = vv ? vv.offsetTop : 0;
  if (!_inputFocused && vh > _maxVh) _maxVh = vh;
  if (_maxVh === 0) _maxVh = Math.max(vh, window.innerHeight || 0);
  if (document.body.style.zoom) document.body.style.zoom = '';
  if (document.documentElement.style.zoom) document.documentElement.style.zoom = '';
  document.documentElement.style.setProperty('--app-h', Math.round(vh) + 'px');
  document.documentElement.style.setProperty('--app-top', Math.round(vTop) + 'px');
  var kbOpen = (_maxVh - vh) > 100 || (_inputFocused && vh < 560);
  document.body.classList.toggle('keyboard-open', kbOpen);
  if (window.scrollX !== 0 || window.scrollY !== 0 || (vv && (vv.offsetLeft !== 0 || vv.offsetTop !== 0))) {
    window.scrollTo(0, 0);
  }
}
window.addEventListener('resize', fitAppScale);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', fitAppScale);
  window.visualViewport.addEventListener('scroll', fitAppScale);
}
document.addEventListener('focusin', function (e) {
  if (isTextEntryEl(e.target)) {
    _inputFocused = true;
    fitAppScale();
    setTimeout(fitAppScale, 120);
    setTimeout(fitAppScale, 320);
  }
});
document.addEventListener('focusout', function () {
  _inputFocused = false;
  setTimeout(fitAppScale, 80);
});
window.addEventListener('orientationchange', function () {
  _maxVh = 0;
  setTimeout(fitAppScale, 120);
  window.scrollTo(0, 0);
});
fitAppScale();
// Madoka 資料備份：匯出 / 匯入全部 localStorage
// 涵蓋對話記憶（madoka_offline_memory_v4）、好感度、助理資料、設定（含 API Key）、POV 快取，
// 以及任何未來新增的 key——用列舉全部 key 的方式，不寫死清單。
// 注意：備份檔包含 API Key，請提醒使用者把檔案當密碼保管、不要外傳。

function madokaExportBackup(){
  var data = { app: 'madoka-app', version: 1, exportedAt: new Date().toISOString(), entries: {} };
  for (var i = 0; i < localStorage.length; i++){
    var k = localStorage.key(i);
    data.entries[k] = localStorage.getItem(k);
  }
  var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'madoka-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
}

function madokaImportBackup(file){
  var reader = new FileReader();
  reader.onload = function(){
    var data;
    try { data = JSON.parse(reader.result); }
    catch (e) { alert('備份檔讀取失敗：' + e.message); return; }
    if (!data || data.app !== 'madoka-app' || !data.entries) { alert('這不是 Madoka 備份檔'); return; }
    if (!confirm('匯入會覆蓋目前的對話、好感度與設定。\n匯入前會先自動下載一份目前資料的備份，確定要匯入嗎？')) return;
    madokaExportBackup(); // 先備份目前資料，匯錯還能救回來
    var failed = [];
    Object.keys(data.entries).forEach(function(k){
      try { localStorage.setItem(k, data.entries[k]); }
      catch (e) { failed.push(k); }
    });
    if (failed.length) alert('有 ' + failed.length + ' 個項目因空間不足未能匯入（通常是照片快取），對話與好感度不受影響。');
    alert('匯入完成，App 將重新載入。');
    location.reload();
  };
  reader.readAsText(file);
}

// 設定對話框接線（在 renderer.js 初始化處呼叫一次）
function madokaBindBackupButtons(){
  var btnExport = document.getElementById('btn-export-backup');
  var btnImport = document.getElementById('btn-import-backup');
  var fileInput = document.getElementById('backup-file-input');
  if (btnExport) btnExport.addEventListener('click', madokaExportBackup);
  if (btnImport && fileInput) btnImport.addEventListener('click', function(){ fileInput.click(); });
  if (fileInput) fileInput.addEventListener('change', function(){
    if (fileInput.files && fileInput.files[0]) madokaImportBackup(fileInput.files[0]);
    fileInput.value = '';
  });
}

try{madokaBindBackupButtons();}catch(e){}
