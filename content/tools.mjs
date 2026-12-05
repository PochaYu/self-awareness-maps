// 調節工具箱：難受的當下可以馬上用的方法，依「容納之窗」（量尺 B）的三個區域分類。
// 文字全部自行撰寫；每個工具都標明證據等級與來源，來源寫在 references.mjs。
// ready: false 的工具還只有清單資料（名稱、何時用、時間、預計的證據等級），內容待寫。

export const toolbox = {
  title: '調節工具箱',
  en: 'Regulation Toolbox',
  lead: '難受的當下，先看看自己在容納之窗的哪一區，再挑一個工具試試。做之前和做之後，用量尺 A 各打一次分數，慢慢就會知道哪些工具對自己有用。',
  zones: [
    { key: 'hyper', name: '太激動的時候', scale: '過度激發', goal: '先讓身體慢下來', color: '#A8402C' },
    { key: 'hypo', name: '太麻木的時候', scale: '低激發', goal: '讓自己回到當下', color: '#3E5585' },
    { key: 'window', name: '還在窗內，但很難受', scale: '窗內', goal: '先安撫自己', color: '#2F7A55' },
  ],
  tools: [
    {
      no: '01', zone: 'hyper', ready: true,
      title: '延長吐氣', en: 'Extended Exhale',
      tagline: '心跳很快、呼吸變淺的時候，先讓吐氣變長。',
      when: ['心跳加快，呼吸又急又淺', '強度到 6 分以上，腦袋停不下來', '上台、開口或做決定之前'],
      time: '1–3 分鐘',
      where: '坐著、站著都可以，旁人看不太出來',
      rhythm: { in: 4, out: 6, caption: '一輪大約 10 秒，等於每分鐘呼吸 6 次' },
      steps: [
        '坐穩或站穩，肩膀放下，一手輕放在肚子上。',
        '用鼻子吸氣，心裡數 1、2、3、4，感覺肚子微微鼓起。',
        '用嘴巴慢慢吐氣，像在吹涼一口熱湯，數到 6；能更長也可以。',
        '重複 5–10 輪。不用吸得很深，重點是吐氣比吸氣長。',
      ],
      variant: {
        title: '更快的版本：生理嘆息',
        text: '用鼻子吸一口氣，快吸滿時再補吸一小口，然後用嘴巴長長地吐氣。當下做 2–3 次就好；研究裡的做法是每天練習 5 分鐘。',
      },
      why: '吐氣時，心跳本來就會自然慢下來一點。把吐氣拉長、讓呼吸慢到每分鐘 6 次左右，能加強這種調節，心跳和緊繃感比較容易降下來。專心數拍子，也讓停不下來的念頭有個地方可以放。',
      caution: '有些人一專心注意呼吸反而更緊張，或覺得頭暈、喘不過氣。遇到這種情況就停下來，改用工具 06「腳踩地面、環顧四周」或工具 04「動一動」。不要憋氣；有氣喘或心肺疾病的人，以舒服為原則。',
      evidence: {
        level: 'A',
        note: '系統性回顧發現，每分鐘 4–10 次的慢呼吸和心率變異度上升、焦慮與激動感下降有關。隨機對照試驗的統合分析顯示，呼吸練習對壓力有小到中等的效果。另一項隨機對照試驗中，每天 5 分鐘的生理嘆息，提升正向情緒的幅度大於正念冥想。',
        refs: ['Zaccaro2018', 'Fincham2023', 'Balban2023'],
      },
      related: ['001', '019', '057'],
      alsoTry: ['06', '04'],
      closing: '先照顧身體，想法會慢慢跟上來。',
    },
    { no: '02', zone: 'hyper', title: '冷水降溫', en: 'Cool Down with Cold Water', when: '強度 8 分以上，快要失控', time: '30 秒–1 分鐘', level: 'B' },
    { no: '03', zone: 'hyper', title: '漸進式肌肉放鬆', en: 'Progressive Muscle Relaxation', when: '全身緊繃，睡前放鬆不下來', time: '10–15 分鐘', level: 'A' },
    { no: '04', zone: 'hyper', also: 'hypo', title: '動一動', en: 'Move It Out', when: '激動時快走、爬樓梯；麻木時慢慢走、伸展', time: '5–20 分鐘', level: 'A' },
    { no: '05', zone: 'hypo', title: '感官接地 5-4-3-2-1', en: '5-4-3-2-1 Grounding', when: '恍神、腦袋空白，好像不在這裡', time: '2–5 分鐘', level: 'B' },
    { no: '06', zone: 'hypo', title: '腳踩地面、環顧四周', en: 'Orienting', when: '覺得不真實，和周遭有距離', time: '1–2 分鐘', level: 'B' },
    { no: '07', zone: 'window', title: '自我疼惜小練習', en: 'Self-Compassion Break', when: '自責，覺得自己很糟', time: '1–3 分鐘', level: 'A' },
    { no: '08', zone: 'window', title: '安撫的觸碰', en: 'Soothing Touch', when: '委屈、孤單，想被抱一下', time: '1 分鐘', level: 'B' },
    { no: '09', zone: 'window', title: '五感自我安撫', en: 'Self-Soothing with the Senses', when: '難過但安全，想好好照顧自己', time: '5–15 分鐘', level: 'B' },
  ],
  safety: {
    title: '個人安全計畫', en: 'Safety Plan', ready: false, level: 'A',
    when: '狀態好的時候先寫好，難受時照著做', time: '第一次約 20–30 分鐘',
  },
};
