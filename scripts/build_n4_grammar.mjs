import fs from 'node:fs';
import path from 'node:path';
import { toJapaneseReading } from '../server/dist/utils/japaneseReading.js';

const OUT_PATH = path.resolve('d:/Tool Learn Nihon/data/grammar/n4-grammar.json');

const LESSONS_PART_1 = [
  {
    lessonNumber: 26,
    youtubeId: 'Bofc2RvFxpg',
    theme: 'Giải thích, nhấn mạnh & nhờ vả lịch sự (～んです)',
    points: [
      {
        pattern: 'V普通形 / Aい / Aな + な / N + な + んです',
        meaning: 'Nhấn mạnh, giải thích lý do / hoàn cảnh hoặc hỏi xác nhận tình huống',
        formation: 'Động từ thể thường + んです | Tính từ -い + んです | Tính từ -な / Danh từ + なんです',
        usage: 'Dùng khi người nói muốn giải thích nguyên nhân cho điều đối phương thấy/nghe, hoặc hỏi rõ hơn về tình huống đang diễn ra (hội thoại dùng んです, văn viết dùng のです).',
        tip: 'Tính từ đuôi な và Danh từ ở thể khẳng định hiện tại BẮT BUỘC thêm な trước んです (VD: 暇なんです, 雨なんです).',
        examples: [
          { jp: 'どうしたんですか。おなかが痛いんです。', vi: 'Bạn bị làm sao thế? — Tôi bị đau bụng.' },
          { jp: '日本語が上手ですね。どのくらい勉強したんですか。', vi: 'Bạn giỏi tiếng Nhật quá. Bạn đã học bao lâu rồi vậy?' },
        ],
      },
      {
        pattern: 'Vていただけませんか',
        meaning: 'Anh/chị có thể làm giúp tôi ~ được không ạ? (nhờ vả rất lịch sự)',
        formation: 'Động từ thể て + いただけませんか',
        usage: 'Lịch sự hơn ～てください và ～てくれませんか. Thường đi kèm mở đầu bằng câu trình bày hoàn cảnh dùng ～んですが.',
        tip: 'Công thức vàng khi nhờ người Nhật: [Hoàn cảnh] んですが、[Yêu cầu] ていただけませんか。',
        examples: [
          { jp: '漢字の読み方が分からないんですが、教えていただけませんか。', vi: 'Tôi không biết cách đọc chữ Kanji này, anh chỉ giúp tôi được không ạ?' },
          { jp: 'ちょっと寒いんですが、窓を閉めていただけませんか。', vi: 'Trời hơi lạnh, bạn đóng giúp mình cửa sổ được không?' },
        ],
      },
      {
        pattern: 'Từ để hỏi + Vたらいいですか',
        meaning: 'Tôi nên làm ~ như thế nào / ở đâu / khi nào thì tốt?',
        formation: 'どこで / いつ / どう / 何を + Động từ thể た + らいいですか',
        usage: 'Dùng để xin lời khuyên hoặc hướng dẫn từ người khác.',
        tip: 'Thể たら = Thể た + ら (VD: 出した → 出したら, 買った → 買ったら).',
        examples: [
          { jp: '燃えるゴミはいつ出したらいいですか。', vi: 'Rác cháy được thì tôi nên vứt khi nào ạ?' },
          { jp: 'カメラを買いたいんですが、どこで買ったらいいですか。', vi: 'Tôi muốn mua máy ảnh, nên mua ở đâu thì tốt ạ?' },
        ],
      },
      {
        pattern: 'N + は + 好きです / 嫌いです / 上手です / あります (nhấn mạnh chủ đề)',
        meaning: 'Đưa tân ngữ lên làm chủ đề nhấn mạnh hoặc tương phản',
        formation: 'Thay trợ từ が/を bằng は để nhấn mạnh chủ đề câu',
        usage: 'Khi nhắc lại đối tượng vừa được nói tới hoặc đối chiếu (A thì có nhưng B thì không).',
        tip: 'Chú ý sắc thái đối lập: 「コーヒーは飲みますが、お酒は飲みません。」',
        examples: [
          { jp: 'ベトナム料理は好きですが、辛い料理はあまり食べません。', vi: 'Món Việt thì tôi thích, nhưng đồ cay thì tôi ít ăn.' },
          { jp: '日本語の新聞は読めますか。', vi: 'Báo tiếng Nhật bạn có đọc được không?' },
        ],
      },
    ],
  },
  {
    lessonNumber: 27,
    youtubeId: 'liZ6SLCEbb4',
    theme: 'Thể khả năng (可能形) & phân biệt 見える・聞こえる',
    points: [
      {
        pattern: 'Động từ thể khả năng (V可能形)',
        meaning: 'Có thể làm ~ (năng lực bản thân hoặc điều kiện cho phép)',
        formation: 'Nhóm 1: cột い → cột え + ます (書きます → 書けます) | Nhóm 2: bỏ ます + られます (食べられます) | Nhóm 3: します → できます, 来ます → 来られます',
        usage: 'Thay cho ～ことができます nhưng tự nhiên và gọn hơn nhiều trong giao tiếp. Tân ngữ đi kèm chuyển từ を sang が.',
        tip: 'Tất cả động từ sau khi chia sang thể khả năng đều trở thành động từ Nhóm 2! (VD: 書けます → 書けない / 書けて / 書けた).',
        examples: [
          { jp: '私は漢字が読めます。', vi: 'Tôi có thể đọc được chữ Kanji.' },
          { jp: 'この銀行でドルが換えられます。', vi: 'Ở ngân hàng này có thể đổi được đô la.' },
        ],
      },
      {
        pattern: '見えます・聞こえます',
        meaning: 'Nhìn thấy / Nghe thấy (một cách tự nhiên đập vào mắt, vào tai)',
        formation: 'Danh từ + が + 見えます / 聞こえます',
        usage: 'Khác với 見られます / 聞けます (có chủ ý xem/nghe khi điều kiện cho phép). 見えます/聞こえます diễn tả cảnh vật hay âm thanh tự lọt vào giác quan.',
        tip: 'Thấy núi Phú Sĩ từ cửa sổ → 富士山が見えます. Được xem phim ở rạp → 映画が見られます.',
        examples: [
          { jp: '部屋の窓から海が見えます。', vi: 'Từ cửa sổ phòng có thể nhìn thấy biển.' },
          { jp: '隣の部屋からピアノの音が聞こえます。', vi: 'Từ phòng bên cạnh vọng lại tiếng đàn piano.' },
        ],
      },
      {
        pattern: 'N + が + できます',
        meaning: 'Hoàn thành, được xây xong, xuất hiện mới',
        formation: 'Danh từ (công trình, sản phẩm) + が + できました',
        usage: 'Ngoài nghĩa "có thể làm", できます còn mang nghĩa một công trình/món đồ mới được hoàn thành hoặc xây dựng xong.',
        tip: 'Thường đi với 駅前に (trước nhà ga), 新しい (mới), もうすぐ (sắp).',
        examples: [
          { jp: '駅の前に大きいスーパーができました。', vi: 'Trước nhà ga vừa mới xây xong một siêu thị lớn.' },
          { jp: '修理はいつできますか。', vi: 'Khi nào thì sửa xong ạ?' },
        ],
      },
      {
        pattern: 'しか + Phủ định / は (tương phản)',
        meaning: 'Chỉ ~ thôi (mang sắc thái ít, không đủ so với mong đợi)',
        formation: 'Danh từ / Lượng từ + しか + Động từ thể phủ định (ません / ない)',
        usage: 'Khác với だけ (trung tính), しか luôn đi với thể phủ định để nhấn mạnh sự ít ỏi.',
        tip: 'しか thay thế trực tiếp cho trợ từ は/が/を, nhưng đi sau で/に/から (VD: ここでしか買えません).',
        examples: [
          { jp: 'ひらがなしか書けません。', vi: 'Tôi chỉ viết được mỗi Hiragana thôi.' },
          { jp: '財布に500円しかありません。', vi: 'Trong ví chỉ còn có 500 yên thôi.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 28,
    youtubeId: '0laezztlrR8',
    theme: 'Hành động song song (～ながら), thói quen & liệt kê lý do (～し)',
    points: [
      {
        pattern: 'V1ます (bỏ ます) + ながら + V2',
        meaning: 'Vừa làm V1 vừa làm V2 (cùng một chủ ngữ)',
        formation: 'Động từ 1 (gốc ます) + ながら + Động từ 2 (hành động chính)',
        usage: 'Diễn tả hai hành động xảy ra đồng thời bởi cùng một người; V2 luôn là hành động trọng tâm.',
        tip: 'Hành động chính luôn đứng ở vế sau (V2): 音楽を聞きながら勉強します (học là chính).',
        examples: [
          { jp: '音楽を聞きながらジョギングします。', vi: 'Tôi vừa nghe nhạc vừa chạy bộ.' },
          { jp: 'アルバイトをしながら大学で勉強しています。', vi: 'Tôi vừa đi làm thêm vừa học đại học.' },
        ],
      },
      {
        pattern: 'Vています (thói quen lặp đi lặp lại)',
        meaning: 'Thường xuyên làm ~ (thói quen ở hiện tại)',
        formation: 'Động từ thể て + います',
        usage: 'Ngoài diễn tả hành động đang diễn ra, Vています còn dùng cho thói quen sinh hoạt đều đặn hiện tại (nếu là thói quen trong quá khứ dùng Vていました).',
        tip: 'Thường đi với 毎朝, 毎週, いつも, よく.',
        examples: [
          { jp: '毎朝6時に起きて散歩しています。', vi: 'Mỗi sáng tôi đều dậy lúc 6 giờ rồi đi dạo.' },
          { jp: '休みの日はたいてい家で映画を見ています。', vi: 'Ngày nghỉ tôi thường xem phim ở nhà.' },
        ],
      },
      {
        pattern: 'Câu 1 (thể thường) + し、Câu 2 (thể thường) + し、～',
        meaning: 'Vừa ~ lại vừa ~ / Đã ~ lại còn ~ (liệt kê đặc điểm hoặc nhiều lý do)',
        formation: 'V普通形 / Aい / Aなだ / Nだ + し',
        usage: 'Liệt kê từ 2 đặc điểm cùng chiều trở lên (cùng khen hoặc cùng chê), hoặc nêu nhiều lý do dẫn đến kết luận ở cuối câu.',
        tip: 'Trợ từ が/を thường đổi thành も để nhấn mạnh thêm sắc thái "cũng".',
        examples: [
          { jp: 'この店は安いし、おいしいし、よく来ます。', vi: 'Quán này vừa rẻ lại vừa ngon nên tôi hay đến.' },
          { jp: '頭も痛いし、熱もあるし、今日は会社を休みます。', vi: 'Vừa đau đầu lại vừa bị sốt nên hôm nay tôi xin nghỉ làm.' },
        ],
      },
      {
        pattern: 'それに / それで',
        meaning: 'Hơn nữa (それに) · Chính vì thế (それで)',
        formation: 'Đứng ở đầu câu thứ 2 để nối ý với câu trước',
        usage: 'それに bổ sung thêm thông tin cùng chiều; それで dẫn ra kết quả từ lý do đã nêu ở câu trước.',
        tip: 'Đừng nhầm: それに = thêm vào đó (bổ sung), それで = vì thế nên (kết quả).',
        examples: [
          { jp: 'この部屋は広いです。それに、駅から近いです。', vi: 'Căn phòng này rộng. Hơn nữa lại gần nhà ga.' },
          { jp: '道が混んでいました。それで、遅れてしまいました。', vi: 'Đường bị tắc. Chính vì thế tôi đã đến muộn.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 29,
    youtubeId: '1AWzdFh93ck',
    theme: 'Trạng thái tự động từ (～ています) & hoàn tất/nuối tiếc (～てしまいました)',
    points: [
      {
        pattern: 'Tự động từ (V自動詞) + ています',
        meaning: 'Đang ở trong trạng thái ~ (kết quả còn lưu lại trước mắt)',
        formation: 'Tự động từ thể て + います (trợ từ đứng trước chủ thể là が)',
        usage: 'Miêu tả trạng thái hiện tại của đồ vật/sự việc mà người nói đang nhìn thấy (cửa đang mở, đèn đang bật, cốc bị vỡ, áo bị rách...).',
        tip: 'Nhớ cặp Tự động từ (が + Vています) vs Tha động từ (を + Vます): 窓が開いています (cửa sổ đang mở).',
        examples: [
          { jp: '窓が開いています。', vi: 'Cửa sổ đang mở.' },
          { jp: 'このコップは割れています。', vi: 'Cái cốc này bị nứt/vỡ rồi.' },
        ],
      },
      {
        pattern: 'Vてしまいます / Vてしまいました',
        meaning: '1) Làm xong hoàn toàn  2) Lỡ làm ~ mất rồi (nuối tiếc, ngoài ý muốn)',
        formation: 'Động từ thể て + しまいます (hội thoại thân mật: ～ちゃう / ～じゃう)',
        usage: 'Nghĩa 1 nhấn mạnh hành động đã hoàn thành 100%; Nghĩa 2 bày tỏ sự tiếc nuối, lúng túng vì sự cố không mong muốn.',
        tip: 'Khi có 全部 (toàn bộ), もう (đã xong) → nghĩa hoàn thành. Khi có 忘れました, 壊れました, なくしました → nghĩa nuối tiếc.',
        examples: [
          { jp: 'その本はもう全部読んでしまいました。', vi: 'Cuốn sách đó tôi đã đọc xong hết rồi.' },
          { jp: '電車の中に傘を忘れてしまいました。', vi: 'Tôi lỡ để quên ô trên tàu điện mất rồi.' },
        ],
      },
      {
        pattern: 'ありました (tìm thấy rồi!)',
        meaning: 'Đã tìm thấy đồ vật bị mất / đang tìm',
        formation: 'Danh từ + が + ありました',
        usage: 'Khi tìm kiếm một món đồ và phát hiện ra nó ở đâu đó, người Nhật dùng quá khứ ありました thay vì あります.',
        tip: 'Thường thốt lên 「あ、あった！」 (A, thấy rồi!) khi tìm thấy chìa khóa, ví tiền.',
        examples: [
          { jp: '探していた鍵がポケットの中にありました。', vi: 'Chiếc chìa khóa đang tìm hóa ra ở ngay trong túi áo.' },
          { jp: 'かばんが見つかりましたか。— はい、駅の事務所にありました。', vi: 'Bạn đã tìm thấy cặp chưa? — Rồi, nó ở văn phòng nhà ga.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 30,
    youtubeId: 'WswI2TCwC6U',
    theme: 'Trạng thái có chủ đích (～てあります) & chuẩn bị sẵn (～ておきます)',
    points: [
      {
        pattern: 'N + が + Tha động từ (V他動詞) + てあります',
        meaning: 'Đã được ai đó làm ~ sẵn rồi (tồn tại trạng thái có chủ đích)',
        formation: 'Danh từ + が + Tha động từ thể て + あります',
        usage: 'Diễn tả trạng thái hiện tại là kết quả của một hành động có chủ đích từ trước (bàn đã được dọn sẵn, lịch đã được dán trên tường, hoa đã được cắm sẵn).',
        tip: 'Phân biệt nhanh: 自 + ています (tự nhiên/không rõ mục đích) vs 他 + てあります (ai đó cố tình làm sẵn vì mục đích nào đó).',
        examples: [
          { jp: '壁にカレンダーが掛けてあります。', vi: 'Trên tường có treo sẵn tờ lịch.' },
          { jp: '机の上に料理が並べてあります。', vi: 'Trên bàn có bày sẵn các món ăn.' },
        ],
      },
      {
        pattern: 'Vておきます',
        meaning: 'Làm sẵn ~ trước (để chuẩn bị cho việc sắp tới / giữ nguyên trạng thái)',
        formation: 'Động từ thể て + おきます (hội thoại thân mật: ～とく)',
        usage: '1) Chuẩn bị trước cho một sự kiện sắp diễn ra; 2) Thu dọn sau khi dùng xong; 3) Cứ để nguyên trạng thái như vậy.',
        tip: 'Đi kèm các cụm 事前に (trước), 旅行の前に (trước chuyến đi), そのまま (cứ để nguyên).',
        examples: [
          { jp: '旅行の前にホテルを予約しておきます。', vi: 'Trước chuyến du lịch tôi sẽ đặt sẵn khách sạn.' },
          { jp: '次も使いますから、はさみはここに置いておいてください。', vi: 'Lát nữa còn dùng tiếp nên cứ để sẵn cái kéo ở đây nhé.' },
        ],
      },
      {
        pattern: 'まだ + Vています / Vていません',
        meaning: 'Vẫn còn đang ~ / Vẫn chưa ~',
        formation: 'まだ + khẳng định (vẫn còn) | まだ + phủ định (vẫn chưa)',
        usage: 'Diễn tả một trạng thái hay hành động vẫn tiếp diễn cho tới thời điểm nói.',
        tip: 'Trả lời cho 「もう〜ましたか」: Rồi → 「はい、もう〜ました」; Chưa → 「いいえ、まだです / まだ〜ていません」.',
        examples: [
          { jp: '外はまだ雨が降っています。', vi: 'Bên ngoài trời vẫn còn đang mưa.' },
          { jp: 'レポートはまだ終わっていません。', vi: 'Báo cáo tôi vẫn chưa làm xong.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 31,
    youtubeId: 'x2Fcv1NnUPY',
    theme: 'Thể ý chí (意向形) & dự định, kế hoạch (～つもり / ～予定)',
    points: [
      {
        pattern: 'Thể ý chí (V意向形) — Vよう',
        meaning: 'Hãy cùng ~ nhé! / Để mình ~ (dạng thông thường của ～ましょう)',
        formation: 'Nhóm 1: cột い → cột お + う (行きます → 行こう) | Nhóm 2: bỏ ます + よう (食べよう) | Nhóm 3: しよう, 来よう (こよう)',
        usage: 'Dùng để rủ rê thân mật hoặc tự nhủ quyết tâm bản thân.',
        tip: 'Ghi nhớ nhanh Nhóm 1: い→おう, き→こう, し→そう, ち→とう, み→もう, り→ろう.',
        examples: [
          { jp: 'ちょっと休憩しよう。', vi: 'Nghỉ giải lao một chút đi.' },
          { jp: '一緒に昼ご飯を食べに行こうよ。', vi: 'Cùng đi ăn trưa đi nào.' },
        ],
      },
      {
        pattern: 'V意向形 + と思っています',
        meaning: 'Tôi đang dự định / tính sẽ ~',
        formation: 'Động từ thể ý chí + と思っています (dự định đã nung nấu từ trước)',
        usage: 'Diễn tả ý định đã suy nghĩ từ trước và kéo dài tới hiện tại. (Nếu mới nảy ra ý định ngay lúc nói thì dùng と思います).',
        tip: 'Khi nói về ý định của ngôi thứ 3 BẮT BUỘC dùng と思っています (không dùng と思います).',
        examples: [
          { jp: '来年日本へ留学しようと思っています。', vi: 'Tôi đang dự định sang năm sẽ đi du học Nhật Bản.' },
          { jp: '週末は家でゆっくり休もうと思っています。', vi: 'Cuối tuần tôi định ở nhà nghỉ ngơi thoải mái.' },
        ],
      },
      {
        pattern: 'Vる / Vない + つもりです',
        meaning: 'Có dự định sẽ ~ / Dự định sẽ không ~ (ý chí kiên quyết hơn)',
        formation: 'Động từ thể từ điển (Vる) hoặc thể ない (Vない) + つもりです',
        usage: 'Thể hiện dự định rõ ràng, chắc chắn của người nói.',
        tip: 'Vないつもりです (dự định không làm) khác với Vるつもりはありません (hoàn toàn không có ý định làm).',
        examples: [
          { jp: '大学を卒業したら、日本で働くつもりです。', vi: 'Sau khi tốt nghiệp đại học, tôi dự định sẽ làm việc tại Nhật.' },
          { jp: '明日はお酒を飲まないつもりです。', vi: 'Ngày mai tôi dự định sẽ không uống rượu.' },
        ],
      },
      {
        pattern: 'Vる / Nの + 予定です',
        meaning: 'Có kế hoạch / lịch trình sẽ ~',
        formation: 'Động từ thể từ điển / Danh từ + の + 予定です',
        usage: 'Dùng cho lịch trình đã được sắp xếp, lên kế hoạch trước (lịch công tác, lịch tàu bay, lịch sự kiện).',
        tip: '予定 mang tính khách quan/lịch trình hơn つもり (ý chí cá nhân).',
        examples: [
          { jp: '会議は3時に終わる予定です。', vi: 'Cuộc họp dự kiến sẽ kết thúc lúc 3 giờ.' },
          { jp: '来月、大阪へ出張の予定です。', vi: 'Tháng sau tôi có lịch đi công tác Osaka.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 32,
    youtubeId: 'vDZdFJp54WU',
    theme: 'Lời khuyên (～ほうがいい) & suy đoán (～でしょう / ～かもしれません)',
    points: [
      {
        pattern: 'Vた / Vない + ほうがいいです',
        meaning: 'Nên làm ~ / Không nên làm ~ (lời khuyên mạnh)',
        formation: 'Khẳng định: Vた + ほうがいいです | Phủ định: Vない + ほうがいいです',
        usage: 'Khuyên người khác nên hoặc không nên làm gì. Vì sắc thái khá mạnh nên cẩn thận khi dùng với cấp trên.',
        tip: 'Rất hay nhầm: Khuyên NÊN làm dùng thể QUÁ KHỨ Vた (chứ không phải Vる)! VD: 早く寝たほうがいいです.',
        examples: [
          { jp: '毎日運動したほうがいいですよ。', vi: 'Bạn nên tập thể dục mỗi ngày nhé.' },
          { jp: '熱がありますから、今夜はお風呂に入らないほうがいいです。', vi: 'Vì đang bị sốt nên tối nay bạn không nên tắm bồn.' },
        ],
      },
      {
        pattern: 'V普通形 / Aい / Aな / N + でしょう',
        meaning: 'Chắc là ~ / Có lẽ là ~ (suy đoán có căn cứ, độ chắc ~70–80%)',
        formation: 'Thể thường (Aな và N bỏ だ) + でしょう',
        usage: 'Đưa ra suy đoán dựa trên thông tin, kinh nghiệm hay dự báo (hay dùng trong dự báo thời tiết).',
        tip: 'Thể thông thường của でしょう là だろう.',
        examples: [
          { jp: '明日はたぶん晴れるでしょう。', vi: 'Ngày mai chắc trời sẽ nắng đấy.' },
          { jp: '道が混んでいますから、バスは遅れるでしょう。', vi: 'Đường đang tắc nên chắc xe buýt sẽ đến muộn.' },
        ],
      },
      {
        pattern: 'V普通形 / Aい / Aな / N + かもしれません',
        meaning: 'Biết đâu ~ / Có thể là ~ (khả năng thấp hơn, ~30–50%)',
        formation: 'Thể thường (Aな và N bỏ だ) + かもしれません',
        usage: 'Diễn tả khả năng có thể xảy ra nhưng người nói không chắc chắn lắm.',
        tip: 'Thường đi với phó từ ひょっとしたら (biết đâu chừng) hoặc もしかしたら.',
        examples: [
          { jp: '午後は雨が降るかもしれません。', vi: 'Buổi chiều có thể trời sẽ mưa đấy.' },
          { jp: '約束の時間に間に合わないかもしれません。', vi: 'Có thể tôi sẽ không kịp giờ hẹn mất.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 33,
    youtubeId: 'uxcqiuwQ3ds',
    theme: 'Thể mệnh lệnh (命令形), cấm đoán (禁止形) & trích dẫn ý nghĩa',
    points: [
      {
        pattern: 'Thể mệnh lệnh (命令形) & Thể cấm đoán (禁止形)',
        meaning: 'Hãy làm ~ ngay! / Cấm không được làm ~!',
        formation: 'Mệnh lệnh — N1: cột い→え (行け) | N2: +ろ (食べろ) | N3: しろ, 来い(こい)  ||  Cấm đoán — Vる + な (入るな, 食べるな)',
        usage: 'Dùng trong tình huống khẩn cấp (cứu hỏa, nguy hiểm), biển báo giao thông, cổ vũ thể thao, hoặc cấp trên/bố mắng thân mật (nam giới hay dùng).',
        tip: 'Trong giao tiếp bình thường KHÔNG dùng trực tiếp với người lạ hoặc cấp trên vì rất thô lỗ.',
        examples: [
          { jp: '危ない！止まれ！', vi: 'Nguy hiểm! Dừng lại ngay!' },
          { jp: 'ここに車を止めるな。', vi: 'Cấm đỗ xe ở đây.' },
        ],
      },
      {
        pattern: '～と書いてあります / ～と読みます',
        meaning: 'Có viết là ~ / Đọc là ~',
        formation: '「Nội dung biển báo / chữ viết」 + と書いてあります / と読みます',
        usage: 'Dùng để thuật lại dòng chữ ghi trên biển hiệu, bảng thông báo, hoặc cách đọc của một chữ Kanji.',
        tip: 'Đi kèm câu hỏi: あそこに何と書いてありますか (Ở đằng kia có viết gì thế?).',
        examples: [
          { jp: 'あそこに「立入禁止」と書いてあります。', vi: 'Ở đằng kia có ghi là "Cấm vào".' },
          { jp: 'この漢字は「ちゅうしゃじょう」と読みます。', vi: 'Chữ Kanji này đọc là "chuushajou" (bãi đỗ xe).' },
        ],
      },
      {
        pattern: 'X は Y という意味です',
        meaning: 'X có nghĩa là Y',
        formation: 'Từ/Biểu tượng X + は + Giải thích Y (thể thường) + という意味です',
        usage: 'Giải thích ý nghĩa của một từ vựng, chữ Hán hoặc ký hiệu/biển báo.',
        tip: 'Cấu trúc hỏi nghĩa cực hữu ích: 「〜はどういう意味ですか。」',
        examples: [
          { jp: '「使用禁止」は使ってはいけないという意味です。', vi: '"Sử dụng cấm chỉ" có nghĩa là không được sử dụng.' },
          { jp: 'このマークはここでたばこを吸うなという意味です。', vi: 'Biển báo này có nghĩa là cấm hút thuốc ở đây.' },
        ],
      },
      {
        pattern: '～と言っていました / ～と伝えていただけませんか',
        meaning: 'Ai đó đã nói rằng ~ / Nhắn lại giúp tôi là ~ được không?',
        formation: 'Câu trích dẫn (thể thường) + と言っていました / と伝えていただけませんか',
        usage: 'Truyền đạt lại lời nói của người thứ 3 hoặc nhờ người khác nhắn hộ tin nhắn.',
        tip: 'Nếu là câu mệnh lệnh/nhờ vả gián tiếp cũng rút gọn về thể thường trước と.',
        examples: [
          { jp: '田中さんは明日休むと言っていました。', vi: 'Anh Tanaka đã nói là ngày mai anh ấy nghỉ.' },
          { jp: '部長に少し遅れると伝えていただけませんか。', vi: 'Chị nhắn lại giúp trưởng phòng là tôi sẽ đến muộn một chút được không ạ?' },
        ],
      },
    ],
  },
  {
    lessonNumber: 34,
    youtubeId: 'xoxfsGfj16M',
    theme: 'Làm theo mẫu (～とおりに), sau khi (～あとで) & trạng thái kèm theo (～て／～ないで)',
    points: [
      {
        pattern: 'Vた / Vる / Nの + とおりに、V2',
        meaning: 'Làm đúng theo như ~ (người khác làm / chỉ dẫn / sách viết)',
        formation: 'Vた (đã làm) / Vる (đang/sẽ làm) / Nの + とおりに',
        usage: 'Làm y hệt theo mẫu, lời nói, bản đồ hoặc sách hướng dẫn.',
        tip: 'Nhớ: sau Danh từ có の (VD: 説明書のとおりに — đúng theo sách hướng dẫn).',
        examples: [
          { jp: '私がやったとおりにやってみてください。', vi: 'Hãy thử làm đúng theo như tôi vừa làm nhé.' },
          { jp: '地図のとおりに行けば、すぐ分かります。', vi: 'Nếu đi đúng theo bản đồ thì sẽ nhận ra ngay.' },
        ],
      },
      {
        pattern: 'Vた / Nの + あとで、V2',
        meaning: 'Sau khi làm V1 / Sau N thì làm V2',
        formation: 'Động từ thể た / Danh từ + の + あとで',
        usage: 'Diễn tả trình tự thời gian rõ ràng: việc 1 hoàn tất xong rồi mới làm việc 2.',
        tip: 'Trái nghĩa với 前に (Vる前に / Nの前に). Nhớ cặp: Vる前に vs Vたあとで!',
        examples: [
          { jp: '仕事が終わったあとで、飲みに行きませんか。', vi: 'Sau khi xong việc, mình đi uống chút gì không?' },
          { jp: '食事のあとで、この薬を飲んでください。', vi: 'Hãy uống thuốc này sau bữa ăn.' },
        ],
      },
      {
        pattern: 'V1て / V1ないで、V2',
        meaning: 'Làm V2 trong trạng thái có V1 / mà không làm V1',
        formation: 'V1 thể て (hoặc thể ない + で) + V2',
        usage: 'Nêu trạng thái đi kèm khi thực hiện V2 (VD: chấm nước tương ăn, không mang ô mà ra ngoài, không tra từ điển mà đọc).',
        tip: 'V1ないで rất hay dùng để thay cho "mà không ~" (VD: 朝ご飯を食べないで学校へ行きました).',
        examples: [
          { jp: 'しょうゆをつけて食べます。', vi: 'Chấm nước tương rồi ăn.' },
          { jp: '辞書を使わないで新聞を読みました。', vi: 'Tôi đã đọc báo mà không dùng từ điển.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 35,
    youtubeId: 'U7MPXRZrfho',
    theme: 'Thể điều kiện (条件形 ～ば) & càng ~ càng ~ (～ば～ほど)',
    points: [
      {
        pattern: 'Thể điều kiện (～ば)',
        meaning: 'Nếu ~ thì ~ (điều kiện giả định chung, điều kiện cần)',
        formation: 'V nhóm 1: cột い→え+ば (書けば) | V nhóm 2: +れば (食べれば) | N3: すれば, 来れば(くれば) | Aい: bỏ い+ければ | Aな/N: +なら',
        usage: 'Nêu điều kiện để kết quả vế sau xảy ra. Không dùng cho yêu cầu/mệnh lệnh ở vế sau khi vế trước là động từ hành động của cùng chủ ngữ.',
        tip: 'Phủ định của ば luôn là ～なければ (VD: 雨が降らなければ — nếu trời không mưa).',
        examples: [
          { jp: 'ボタンを押せば、お釣りが出ます。', vi: 'Nếu nhấn nút thì tiền thừa sẽ ra.' },
          { jp: '安ければ買います。', vi: 'Nếu rẻ thì tôi sẽ mua.' },
        ],
      },
      {
        pattern: 'N + なら',
        meaning: 'Nếu là N thì ~ (nhận chủ đề đối phương vừa nhắc để tư vấn/gợi ý)',
        formation: 'Danh từ + なら + Lời khuyên / Nhận xét',
        usage: 'Dùng khi đối phương nhắc đến một chủ đề (du lịch, mua đồ, nhà hàng...) và bạn đưa ra gợi ý phù hợp cho chủ đề đó.',
        tip: 'Rất tự nhiên trong hội thoại giới thiệu địa điểm: 「温泉なら箱根がいいですよ。」',
        examples: [
          { jp: 'おいしいラーメン屋なら、駅の近くにありますよ。', vi: 'Nếu là quán ramen ngon thì có một quán ở gần nhà ga đấy.' },
          { jp: 'パソコンを買うなら、秋葉原がいいですよ。', vi: 'Nếu mua máy tính thì đến Akihabara là tuyệt nhất.' },
        ],
      },
      {
        pattern: 'Xば + Xほど、～',
        meaning: 'Càng ~ thì càng ~',
        formation: 'Vば Vるほど | Aいければ Aいほど | Aななら Aなほど',
        usage: 'Diễn tả mức độ vế sau tăng tiến tỷ lệ thuận theo sự thay đổi ở vế trước.',
        tip: 'Chỉ lặp lại đúng động từ/tính từ ở cả hai vế: 見れば見るほど (càng nhìn càng...), 練習すればするほど (càng luyện càng...).',
        examples: [
          { jp: '日本語は勉強すればするほど面白くなります。', vi: 'Tiếng Nhật càng học càng thấy thú vị.' },
          { jp: '部屋は広ければ広いほどいいです。', vi: 'Phòng thì càng rộng càng tốt.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 36,
    youtubeId: 'KoytJtci5dA',
    theme: 'Mục đích (～ように), biến đổi khả năng (～ようになる) & cố gắng (～ようにする)',
    points: [
      {
        pattern: 'V1る (phi ý chí / khả năng) / V1ない + ように、V2',
        meaning: 'Để có thể ~ / Để không bị ~ (mục đích)',
        formation: 'V khả năng / Tự động từ / Vない + ように + Hành động V2',
        usage: 'Khác với ために (đi với động từ có chủ ý, cùng chủ ngữ), ように đi với động từ KHÔNG mang ý chí (thể khả năng, 見える, 聞こえる, 分かる, 忘れない...).',
        tip: 'Mẹo nhớ cực nhanh: Thấy thể khả năng hoặc Vない → dùng ように! Thấy động từ chủ ý (買う, 行く) → dùng ために!',
        examples: [
          { jp: '忘れないようにメモします。', vi: 'Tôi ghi chú lại để không bị quên.' },
          { jp: '後ろの人にも聞こえるように、大きい声で話しました。', vi: 'Tôi đã nói to để người ngồi phía sau cũng nghe được.' },
        ],
      },
      {
        pattern: 'Vる / Vない + ようになりました',
        meaning: 'Đã trở nên có thể ~ / Đã bắt đầu ~ (sự thay đổi trạng thái/năng lực)',
        formation: 'Động từ thể khả năng (hoặc Vる / Vない) + ようになりました',
        usage: 'Diễn tả sự chuyển biến từ "trước đây không làm được/không làm" sang "bây giờ đã làm được/đã làm".',
        tip: 'Thường đi với やっと (cuối cùng cũng), だんだん (dần dần).',
        examples: [
          { jp: '毎日練習して、やっと泳げるようになりました。', vi: 'Nhờ luyện tập mỗi ngày nên cuối cùng tôi đã biết bơi.' },
          { jp: '最近、日本の新聞が少し読めるようになりました。', vi: 'Dạo này tôi đã bắt đầu đọc được một chút báo Nhật.' },
        ],
      },
      {
        pattern: 'Vる / Vない + ようにしています / してください',
        meaning: 'Cố gắng duy trì thói quen ~ / Hãy cố gắng ~',
        formation: 'Vる (nên làm) / Vない (tránh làm) + ようにしています',
        usage: 'Thể hiện nỗ lực duy trì một thói quen tốt hằng ngày (ăn nhiều rau, không ngủ muộn, mỗi ngày học 10 từ mới...).',
        tip: 'ようにしてください mang sắc thái khuyên nhẹ nhàng, lịch sự hơn てください.',
        examples: [
          { jp: '健康のために、毎日野菜を食べるようにしています。', vi: 'Vì sức khỏe nên tôi cố gắng ăn rau mỗi ngày.' },
          { jp: '遅刻しないようにしてください。', vi: 'Xin hãy cố gắng đừng đi muộn nhé.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 37,
    youtubeId: 'xNHCD-O_Zqg',
    theme: 'Thể bị động (受身形 ～られます)',
    points: [
      {
        pattern: 'Cách chia thể bị động (V受身形)',
        meaning: 'Được ~ / Bị ~',
        formation: 'Nhóm 1: cột い → cột あ + れます (褒めます → 褒められます, 書きます → 書かれます) | Nhóm 2: bỏ ます + られます | Nhóm 3: されます, 来られます(こられます)',
        usage: 'Chú ý: Với động từ kết thúc bằng う ở Nhóm 1 thì đổi thành わ + れます (誘います → 誘われます).',
        tip: 'Tất cả động từ thể bị động đều chia tiếp như động từ Nhóm 2!',
        examples: [
          { jp: '私は先生に褒められました。', vi: 'Tôi đã được thầy giáo khen.' },
          { jp: '子どものとき、よく母に叱られました。', vi: 'Hồi nhỏ tôi thường bị mẹ mắng.' },
        ],
      },
      {
        pattern: 'Người A は Người B に + (Nを) + V受身形',
        meaning: 'A bị B làm gì đó (bị động trực tiếp & bị động gây phiền toái)',
        formation: 'Chủ thể chịu tác động は + Tác nhân に + (Đối tượng sở hữu を) + V bị động',
        usage: 'Khi bị người khác tác động lên bộ phận cơ thể hay đồ đạc của mình (giẫm chân, lấy ví, làm hỏng máy tính), người Nhật đặt chủ thể bị hại lên làm chủ ngữ は.',
        tip: 'Cấu trúc cực phổ biến trong JLPT N4: 電車で足を踏まれました (Bị giẫm lên chân trên tàu).',
        examples: [
          { jp: '満員電車で隣の人に足を踏まれました。', vi: 'Tôi bị người bên cạnh giẫm lên chân trên tàu đông.' },
          { jp: '弟にパソコンを壊されました。', vi: 'Tôi bị em trai làm hỏng máy tính.' },
        ],
      },
      {
        pattern: 'Vật/Sự việc が/は + (Người によって) + V受身形',
        meaning: 'Cái gì đó được tổ chức / sản xuất / phát minh / sáng tác bởi ~',
        formation: 'Chủ thể vật は/が + (Tác giả によって) + V bị động',
        usage: 'Dùng khi vật/sự kiện là trung tâm câu chuyện. Nếu nhắc tên nhà phát minh, kiến trúc sư, tác giả cụ thể thì dùng によって thay cho に.',
        tip: 'Không dùng に mà dùng によって với các động từ sáng tạo: 書かれました, 設計されました, 発明されました.',
        examples: [
          { jp: '日本の車は世界中に輸出されています。', vi: 'Ô tô của Nhật Bản được xuất khẩu đi khắp thế giới.' },
          { jp: '電話はベルによって発明されました。', vi: 'Điện thoại được phát minh bởi Bell.' },
        ],
      },
      {
        pattern: 'Nから / Nで + 作られます・造られます',
        meaning: 'Được làm từ nguyên liệu ~ (phân biệt から và で)',
        formation: 'Nguyên liệu biến chất: Nから | Vật liệu nhìn thấy rõ: Nで',
        usage: 'Dùng で khi nhìn thành phẩm vẫn nhận ra chất liệu (nhà làm bằng gỗ: 木で); dùng から khi nguyên liệu đã qua chế biến biến đổi chất (bia từ lúa mạch: 麦から).',
        tip: 'Nhớ mẹo: Nhìn thấy nguyên liệu → で (紙で, 木で); Không thấy nguyên liệu gốc → から (米から, 牛乳から).',
        examples: [
          { jp: 'ビールは麦から造られます。', vi: 'Bia được làm từ lúa mạch.' },
          { jp: '日本の古い家は木で造られています。', vi: 'Nhà cổ của Nhật Bản được làm bằng gỗ.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 38,
    youtubeId: 'IvfIdBvL0Ho',
    theme: 'Danh từ hóa động từ với の (Vるのは / Vのが / Vのを)',
    points: [
      {
        pattern: 'Vる + のは + Tính từ です',
        meaning: 'Việc làm ~ thì (thú vị / khó / vất vả...)',
        formation: 'Động từ thể từ điển (Vる) + のは + Tính từ',
        usage: 'Biến một hành động (cụm động từ) thành danh từ để làm chủ ngữ đánh giá.',
        tip: 'Thường đi với 面白い, 楽しい, 難しい, 大変だ, 危険だ.',
        examples: [
          { jp: '日本語を話すのは楽しいです。', vi: 'Việc nói tiếng Nhật thật vui.' },
          { jp: '花を育てるのは難しいですか。', vi: 'Việc trồng hoa có khó không?' },
        ],
      },
      {
        pattern: 'Vる + のが + 好きです / 嫌いです / 上手です / 下手です / 速いです',
        meaning: 'Thích / Ghét / Giỏi / Kém / Nhanh trong việc làm ~',
        formation: 'Động từ thể từ điển (Vる) + のが + Tính từ chỉ năng lực/sở thích',
        usage: 'Dùng khi tân ngữ của 好き/上手/下手 là một hành động thay vì một danh từ đơn.',
        tip: 'Trợ từ đứng sau の trong mẫu này luôn là が!',
        examples: [
          { jp: '私は絵を描くのが好きです。', vi: 'Tôi thích vẽ tranh.' },
          { jp: 'ミラーさんは料理を作るのが上手です。', vi: 'Anh Miller nấu ăn rất giỏi.' },
        ],
      },
      {
        pattern: 'Vる / Vた + のを + 忘れました / 知っていますか',
        meaning: 'Quên mất việc ~ / Bạn có biết việc ~ không?',
        formation: 'Vる + のを忘れました (quên làm gì) | V普通形 + のを知っていますか (biết sự việc gì)',
        usage: 'Đưa cả một mệnh đề động từ làm tân ngữ trực tiếp cho 忘れる và 知っている.',
        tip: 'Chú ý: Trước 忘れました luôn là Vる (VD: 鍵を閉めるのを忘れました — quên khóa cửa).',
        examples: [
          { jp: '牛乳を買うのを忘れてしまいました。', vi: 'Tôi quên béng mất việc mua sữa rồi.' },
          { jp: '鈴木さんが来月結婚するのを知っていますか。', vi: 'Bạn có biết việc anh Suzuki tháng sau kết hôn không?' },
        ],
      },
      {
        pattern: 'Câu (thể thường) + のは + [Từ cần nhấn mạnh] + です',
        meaning: 'Chính là ~ (câu chẻ nhấn mạnh địa điểm, thời gian, người)',
        formation: 'Mệnh đề thể thường + のは + Danh từ (thời gian/nơi chốn/người) + です',
        usage: 'Đưa thông tin quan trọng nhất ra cuối câu ngay trước です để nhấn mạnh.',
        tip: 'Rất giống cấu trúc "It is ... that ..." trong tiếng Anh.',
        examples: [
          { jp: '私が生まれたのはベトナムの小さい町です。', vi: 'Nơi tôi sinh ra chính là một thị trấn nhỏ ở Việt Nam.' },
          { jp: '日本へ来たのは去年の4月です。', vi: 'Thời điểm tôi đến Nhật là tháng 4 năm ngoái.' },
        ],
      },
    ],
  },
];

const LESSONS_PART_2 = [
  {
    lessonNumber: 39,
    youtubeId: 'UMAM5dABAzk',
    theme: 'Nguyên nhân – Lý do gây cảm xúc/kết quả (～て／～で) & ～ので',
    points: [
      {
        pattern: 'Vて / Aいくて / Aなで / Nで、Câu kết quả',
        meaning: 'Vì ~ nên ~ (gây ra cảm xúc hoặc sự cố/trạng thái không chủ ý)',
        formation: 'Vて / Vなくて | Aい → Aくて | Aな / N + で',
        usage: 'Dùng khi vế sau là cảm xúc (うれしい, 悲しい, びっくりした, 安心した), trạng thái khả năng (分からない, 食べられない), hoặc sự cố thiên tai/tai nạn.',
        tip: 'Vế sau KHÔNG dùng câu mệnh lệnh, nhờ vả hay rủ rê (nếu muốn nhờ vả, hãy dùng ので hoặc から!).',
        examples: [
          { jp: 'ニュースを聞いてびっくりしました。', vi: 'Nghe tin đó tôi đã rất bất ngờ.' },
          { jp: '台風で木が倒れました。', vi: 'Vì bão nên cây đã bị đổ.' },
        ],
      },
      {
        pattern: 'V普通形 / Aい / Aな + な / N + な + ので、Câu 2',
        meaning: 'Vì ~ nên ~ (trình bày lý do lịch sự, khách quan, nhẹ nhàng hơn から)',
        formation: 'V普通形 / Aい + ので | Aな / N + なので',
        usage: 'Rất hay dùng khi xin phép, xin lỗi, nhờ vả hoặc giải thích nguyên nhân một cách lịch sự, mềm mại.',
        tip: 'Giống hệt んです: Aな và Danh từ ở thể khẳng định hiện tại phải thêm な trước ので (VD: 病気なので).',
        examples: [
          { jp: '頭が痛いので、早く帰ってもいいですか。', vi: 'Vì tôi bị đau đầu nên cho tôi về sớm được không ạ?' },
          { jp: '明日は日曜日なので、銀行は休みです。', vi: 'Vì ngày mai là Chủ nhật nên ngân hàng nghỉ.' },
        ],
      },
      {
        pattern: 'V途中で / Nの途中で',
        meaning: 'Giữa chừng / Trên đường đang làm ~ thì ~',
        formation: 'Vる + 途中で | Danh từ + の + 途中で',
        usage: 'Diễn tả một sự việc xảy ra xen ngang khi hành động chính mới đi được nửa chừng.',
        tip: 'Hay gặp: 帰る途中で (trên đường về), 映画の途中で (giữa lúc đang xem phim).',
        examples: [
          { jp: '会社へ行く途中で事故がありました。', vi: 'Trên đường đi làm đã xảy ra tai nạn.' },
          { jp: 'コンサートの途中で電話が鳴りました。', vi: 'Giữa buổi hòa nhạc thì chuông điện thoại reo.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 40,
    youtubeId: 'O8SxWokjES4',
    theme: 'Câu hỏi lồng (～か / ～かどうか) & thử làm (～てみます)',
    points: [
      {
        pattern: '[Câu hỏi có từ để hỏi (thể thường)] + か + V (分かります/知っています...)',
        meaning: 'Biết / kiểm tra / nhớ xem [ai / cái gì / ở đâu / khi nào] ~',
        formation: 'Từ để hỏi ... + Thể thường (Aな & N bỏ だ) + か + Động từ',
        usage: 'Lồng một câu hỏi có từ nghi vấn (何, いつ, どこ, だれ, いくら...) vào trong một câu lớn hơn.',
        tip: 'TUYỆT ĐỐI bỏ だ trước か với Danh từ và Tính từ な (VD: どこが有名か — không viết 有名だか).',
        examples: [
          { jp: '会議は何時に始まるか知っていますか。', vi: 'Bạn có biết cuộc họp bắt đầu lúc mấy giờ không?' },
          { jp: 'どのくらいかかるか調べてみます。', vi: 'Tôi sẽ thử kiểm tra xem mất bao lâu.' },
        ],
      },
      {
        pattern: '[Câu hỏi Yes/No (thể thường)] + かどうか + V',
        meaning: 'Có ~ hay không (lồng câu hỏi không có từ để hỏi)',
        formation: 'Thể thường (Aな & N bỏ だ) + かどうか + Động từ',
        usage: 'Dùng khi câu hỏi lồng bên trong là câu hỏi đúng/sai (không có từ để hỏi như 何/いつ/どこ).',
        tip: 'Đi cực hợp với 確かめます (xác nhận), 分かりません (không rõ), 心配です (lo lắng).',
        examples: [
          { jp: '間違いがないかどうか確かめてください。', vi: 'Xin hãy kiểm tra xem có lỗi sai nào không.' },
          { jp: 'パーティーに参加するかどうか教えてください。', vi: 'Hãy cho mình biết cậu có tham gia bữa tiệc hay không nhé.' },
        ],
      },
      {
        pattern: 'Vてみます',
        meaning: 'Thử làm ~ xem sao',
        formation: 'Động từ thể て + みます',
        usage: 'Làm thử một việc gì đó để trải nghiệm hoặc kiểm tra kết quả (mặc thử, ăn thử, hỏi thử, làm thử).',
        tip: 'Chữ みます viết bằng hiragana (không viết 見ます).',
        examples: [
          { jp: 'このズボンを履いてみてもいいですか。', vi: 'Tôi mặc thử chiếc quần này được không ạ?' },
          { jp: 'おいしいですから、ぜひ食べてみてください。', vi: 'Ngon lắm, nhất định hãy ăn thử nhé.' },
        ],
      },
      {
        pattern: 'Aい (bỏ い) + さ',
        meaning: 'Danh từ hóa tính từ chỉ độ đo (chiều dài, độ cao, cân nặng...)',
        formation: '長い → 長さ | 高い → 高さ | 重い → 重さ | 大きい → 大きさ',
        usage: 'Biến tính từ đo lường thành danh từ trừu tượng.',
        tip: 'Cực hay xuất hiện cùng động từ 測ります (đo/cân): 重さを測ります.',
        examples: [
          { jp: '富士山の高さは3776メートルです。', vi: 'Chiều cao của núi Phú Sĩ là 3776 mét.' },
          { jp: 'この荷物の重さを測ってください。', vi: 'Xin hãy cân trọng lượng kiện hành lý này.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 41,
    youtubeId: 'wHDZmyOKG6c',
    theme: 'Cho – Nhận kính ngữ (いただきます・くださいます・やります)',
    points: [
      {
        pattern: 'いただきます / くださいます / やります',
        meaning: 'Nhận từ người bề trên / Người bề trên cho mình / Cho người bề dưới, thú cưng, cây cối',
        formation: 'もらいます → いただきます (nhận từ bề trên) | くれます → くださいます (bề trên cho mình) | あげます → やります (cho em nhỏ/thú/cây)',
        usage: 'Nâng cấp bộ 3 Cho–Nhận ở N5 theo đúng thứ bậc xã hội Nhật Bản.',
        tip: 'Nhớ chiều mũi tên: Bề trên → Mình dùng くださいます (chủ ngữ là bề trên) hoặc いただきます (chủ ngữ là mình).',
        examples: [
          { jp: '私は課長にお土産をいただきました。', vi: 'Tôi đã nhận được quà từ trưởng nhóm.' },
          { jp: '部長が私に本をくださいました。', vi: 'Trưởng phòng đã tặng tôi cuốn sách.' },
        ],
      },
      {
        pattern: 'Vていただきます / Vてくださいます / Vてやります',
        meaning: 'Được bề trên làm giúp / Bề trên làm giúp mình / Làm giúp bề dưới',
        formation: 'Động từ thể て + いただきます / くださいます / やります',
        usage: 'Diễn tả hành động mang ơn/giúp đỡ kèm sắc thái tôn kính hoặc thân mật đúng đối tượng.',
        tip: 'Khi cảm ơn thầy/sếp đã chỉ dạy: 「教えていただき、ありがとうございます。」',
        examples: [
          { jp: '先生に作文を直していただきました。', vi: 'Tôi đã được thầy giáo sửa bài văn giúp.' },
          { jp: '社長が車で駅まで送ってくださいました。', vi: 'Giám đốc đã lái xe đưa tôi ra tận nhà ga.' },
        ],
      },
      {
        pattern: 'Vてくださいませんか',
        meaning: 'Anh/chị có thể làm giúp tôi ~ được không ạ? (lịch sự)',
        formation: 'Động từ thể て + くださいませんか',
        usage: 'Lời nhờ vả lịch sự tương đương ～ていただけませんか (chủ ngữ ẩn là đối phương).',
        tip: 'Mức độ lịch sự tăng dần: てくれる？ < てくれませんか < てくださいませんか / ていただけませんか.',
        examples: [
          { jp: 'すみませんが、この書類をチェックしてくださいませんか。', vi: 'Xin lỗi, anh kiểm tra giúp tôi tài liệu này được không ạ?' },
          { jp: 'もう一度ゆっくり説明してくださいませんか。', vi: 'Thầy có thể giải thích chậm lại một lần nữa được không ạ?' },
        ],
      },
    ],
  },
  {
    lessonNumber: 42,
    youtubeId: 'nA73Nu6wQQk',
    theme: 'Mục đích (～ために) & Công dụng, chi phí (～のに)',
    points: [
      {
        pattern: 'Vる / Nの + ために、V2',
        meaning: 'Để ~ / Vì lợi ích của ~ (mục đích rõ ràng, có chủ ý)',
        formation: 'Động từ thể từ điển (mang ý chí) / Danh từ + の + ために',
        usage: 'Hai vế câu có cùng một chủ ngữ; vế trước là mục tiêu lớn mà chủ ngữ chủ động hướng tới (để mua nhà, vì gia đình, vì sức khỏe).',
        tip: 'So sánh: ために (động từ chủ ý: 家を買うために) vs ように (động từ không chủ ý/khả năng: 話せるように).',
        examples: [
          { jp: '将来、自分の店を持つために貯金しています。', vi: 'Tôi đang tiết kiệm tiền để tương lai mở cửa hàng riêng.' },
          { jp: '家族のために一生懸命働きます。', vi: 'Tôi làm việc hết sức vì gia đình.' },
        ],
      },
      {
        pattern: 'Vる + のに + 使います / いいです / 便利です / かかります / 必要です',
        meaning: 'Dùng để ~ / Tiện lợi cho việc ~ / Tốn (thời gian, tiền) để ~',
        formation: 'Động từ thể từ điển (Vる) + のに + Động từ/Tính từ đánh giá công dụng hoặc chi phí',
        usage: 'Nêu công dụng của đồ vật, đánh giá sự tiện ích, hoặc thời gian/tiền bạc cần thiết để làm một việc.',
        tip: 'Cực hay ra thi JLPT N4: 「このはさみは花を切るのに使います。」 (Cái kéo này dùng để cắt hoa).',
        examples: [
          { jp: 'このアプリは漢字を覚えるのに便利です。', vi: 'Ứng dụng này rất tiện để ghi nhớ chữ Kanji.' },
          { jp: '引っ越しをするのに20万円かかりました。', vi: 'Để chuyển nhà đã tốn hết 20 vạn yên.' },
        ],
      },
      {
        pattern: 'Lượng từ + は / も',
        meaning: 'Ít nhất cũng phải ~ (は) · Tới tận ~ (も)',
        formation: 'Số lượng + は (tối thiểu cần) | Số lượng + も (nhấn mạnh nhiều bất ngờ)',
        usage: 'は nhấn mạnh mức tối thiểu cần thiết; も nhấn mạnh con số lớn hơn dự tính.',
        tip: 'Cặp tương phản siêu hay gặp: 10万円はかかります (Ít nhất cũng tốn 10 vạn) vs 3時間も待ちました (Đợi tới tận 3 tiếng!).',
        examples: [
          { jp: '日本へ行くには、少なくとも15万円はかかります。', vi: 'Để đi Nhật thì ít nhất cũng tốn 15 vạn yên.' },
          { jp: '昨日、雨が降って2時間もバスを待ちました。', vi: 'Hôm qua trời mưa tôi đã phải đợi xe buýt tới tận 2 tiếng đồng hồ.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 43,
    youtubeId: '6bpiS9vkN6E',
    theme: 'Trông có vẻ / Sắp sửa (～そうです) & Đi làm gì rồi quay lại (～てきます)',
    points: [
      {
        pattern: 'Vます (bỏ ます) / Aい (bỏ い) / Aな + そうです',
        meaning: '1) Trông có vẻ ~ (cảm nhận qua mắt)  2) Sắp sửa ~ (dấu hiệu sắp xảy ra)',
        formation: 'V gốc ます + そうです | Aい bỏ い + そうです (ngoại lệ: いい → よさそうです, ない → なさそうです) | Aな + そうです',
        usage: 'Phán đoán trực quan ngay khi nhìn thấy (bánh trông ngon, trời sắp mưa, cúc áo sắp rơi).',
        tip: 'Bẫy thi kinh điển: いい → よさそうです (KHÔNG phải いそうです!). Phủ định của tính từ: ～なさそうです (không có vẻ ~).',
        examples: [
          { jp: '今にも雨が降りそうです。', vi: 'Trời trông sắp đổ mưa đến nơi rồi.' },
          { jp: 'このケーキはとてもおいしそうですね。', vi: 'Chiếc bánh kem này trông ngon quá nhỉ.' },
        ],
      },
      {
        pattern: 'Vてきます',
        meaning: 'Đi làm ~ rồi quay lại ngay',
        formation: 'Động từ thể て + きます',
        usage: 'Diễn tả hành động rời khỏi vị trí hiện tại đi làm việc gì đó một chút rồi sẽ quay trở lại chỗ cũ.',
        tip: 'Rất thông dụng trong sinh hoạt: ちょっとコンビニへ行ってきます (Mình ra cửa hàng tiện lợi chút rồi về ngay).',
        examples: [
          { jp: 'ちょっとコーヒーを買ってきます。', vi: 'Tôi đi mua cà phê một chút rồi quay lại ngay.' },
          { jp: '手を洗ってきますから、少し待ってください。', vi: 'Tôi đi rửa tay một lát rồi ra, đợi chút nhé.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 44,
    youtubeId: 'YhHTAwn5QnM',
    theme: 'Quá mức (～すぎます), Dễ/Khó làm (～やすい／～にくい) & Biến đổi (～く／～にします)',
    points: [
      {
        pattern: 'Vます (bỏ ます) / Aい (bỏ い) / Aな + すぎます',
        meaning: 'Làm ~ quá mức / Quá ~ (thường mang nghĩa tiêu cực, vượt ngưỡng tốt)',
        formation: 'V gốc ます + すぎます | Aい bỏ い + すぎます | Aな + すぎます',
        usage: 'Chỉ mức độ vượt quá giới hạn bình thường (ăn quá nhiều, uống quá chén, phòng quá chật, giá quá đắt).',
        tip: 'すぎます chia như động từ Nhóm 2! (VD: 飲みすぎて頭が痛い — uống quá chén nên đau đầu).',
        examples: [
          { jp: '昨日、お酒を飲みすぎました。', vi: 'Hôm qua tôi đã uống rượu quá chén.' },
          { jp: 'このセーターは私には大きすぎます。', vi: 'Chiếc áo len này quá rộng so với tôi.' },
        ],
      },
      {
        pattern: 'Vます (bỏ ます) + やすいです / にくいです',
        meaning: 'Dễ ~ / Khó ~ (tính chất của sự vật, công cụ hoặc thao tác)',
        formation: 'Động từ gốc ます + やすいです (dễ) / にくいです (khó)',
        usage: 'Đánh giá mức độ thuận tiện, dễ hay khó khi thực hiện hành động lên đồ vật đó (bút dễ viết, giày khó đi, cốc dễ vỡ).',
        tip: 'Cả やすい và にくい đều biến thành Tính từ đuôi い (VD: 書きやすいペン, 割れにくいコップ).',
        examples: [
          { jp: 'このパソコンはとても使いやすいです。', vi: 'Chiếc máy tính này rất dễ sử dụng.' },
          { jp: 'この靴は小さくて歩きにくいです。', vi: 'Đôi giày này chật nên khó đi lắm.' },
        ],
      },
      {
        pattern: 'Aい (bỏ い)く / Aな + に / N + に + します',
        meaning: 'Làm cho trở nên ~ / Chọn quyết định ~',
        formation: 'Aい → ～くします | Aな / N → ～にします',
        usage: '1) Chủ động thay đổi trạng thái của sự vật (vặn nhỏ âm lượng, cắt ngắn tóc); 2) Chọn món/quyết định một phương án (cho tôi món này).',
        tip: 'So sánh: なります (tự trở nên) vs します (mình chủ động làm cho trở nên).',
        examples: [
          { jp: 'テレビの音を小さくしてください。', vi: 'Hãy vặn nhỏ tiếng tivi giúp mình nhé.' },
          { jp: '部屋をきれいにしました。', vi: 'Tôi đã dọn phòng cho sạch sẽ.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 45,
    youtubeId: 'BQOlppVitQU',
    theme: 'Trường hợp (～場合は) & Tuy nhiên / Mặc dù (～のに)',
    points: [
      {
        pattern: 'Vる / Vた / Vない / Aい / Aな + な / N + の + 場合は、～',
        meaning: 'Trong trường hợp ~ thì ~ (giả định tình huống cụ thể, trang trọng)',
        formation: 'Vる / Vた / Vない / Aい / Aな + な / N + の + 場合は',
        usage: 'Rất hay dùng trong quy định, thông báo, hướng dẫn xử lý sự cố (trong trường hợp hỏa hoạn, trong trường hợp nghỉ làm, khi đến muộn...).',
        tip: 'Chú ý danh từ đi với の (VD: 火事の場合は, 雨の場合は).',
        examples: [
          { jp: '会議に間に合わない場合は、連絡してください。', vi: 'Trong trường hợp không kịp giờ họp thì hãy liên lạc nhé.' },
          { jp: '火事の場合は、エレベーターを使わないでください。', vi: 'Trong trường hợp có hỏa hoạn, xin đừng sử dụng thang máy.' },
        ],
      },
      {
        pattern: 'V普通形 / Aい / Aな + な / N + な + のに、～',
        meaning: 'Mặc dù ~ vậy mà ~ (bày tỏ sự bất mãn, ngạc nhiên, tiếc nuối)',
        formation: 'V普通形 / Aい + のに | Aな / N + なのに',
        usage: 'Kết quả ở vế sau hoàn toàn trái ngược với điều đáng lẽ phải xảy ra ở vế trước, kèm cảm xúc ngạc nhiên hoặc thất vọng của người nói.',
        tip: 'Vế sau KHÔNG dùng mệnh lệnh/nhờ vả/rủ rê! Và nhớ: Aな & N thêm な trước のに (VD: 日曜日なのに).',
        examples: [
          { jp: '約束したのに、彼は来ませんでした。', vi: 'Đã hẹn rồi vậy mà anh ấy lại không đến.' },
          { jp: '一生懸命勉強したのに、試験に落ちてしまいました。', vi: 'Đã học hành hết sức vậy mà tôi lại thi trượt mất.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 46,
    youtubeId: '-9QORRkk0mY',
    theme: 'Thời điểm hành động (～ところだ), Vừa mới xong (～ばかり) & Chắc chắn (～はず)',
    points: [
      {
        pattern: 'Vる / Vている / Vた + ところです',
        meaning: 'Sắp sửa làm (Vる) · Đang làm dở (Vている) · Vừa mới làm xong tức thì (Vた)',
        formation: 'Vる + ところです (ngay trước khi) | Vている + ところです (đúng lúc đang) | Vた + ところです (ngay sau khi)',
        usage: 'Nhấn mạnh chính xác khoảnh khắc thời điểm của hành động.',
        tip: 'Thường đi với các phó từ đặc trưng: これから + Vるところ | 今 + Vているところ | たった今 + Vたところ.',
        examples: [
          { jp: 'これから昼ご飯を食べるところです。', vi: 'Bây giờ tôi chuẩn bị ăn trưa đây.' },
          { jp: '今、資料を作っているところです。', vi: 'Hiện tại tôi đang làm tài liệu đây ạ.' },
          { jp: 'たった今、駅に着いたところです。', vi: 'Tôi vừa mới đến nhà ga tức thì luôn.' },
        ],
      },
      {
        pattern: 'Vた + ばかりです',
        meaning: 'Vừa mới ~ (theo cảm nhận chủ quan của người nói là còn rất mới)',
        formation: 'Động từ thể た + ばかりです',
        usage: 'Khác với Vたところ (chỉ vài giây/phút trước), Vたばかり dùng được cả cho khoảng thời gian dài hơn (vài tuần, vài tháng) miễn người nói cảm thấy "vừa mới đây thôi".',
        tip: 'Vừa mới mua tuần trước / vừa mới vào công ty tháng trước → dùng ばかり (KHÔNG dùng ところ!).',
        examples: [
          { jp: '先月、この会社に入ったばかりです。', vi: 'Tôi mới vào làm ở công ty này tháng trước thôi.' },
          { jp: '買ったばかりのカメラが壊れてしまいました。', vi: 'Chiếc máy ảnh vừa mới mua đã bị hỏng mất rồi.' },
        ],
      },
      {
        pattern: 'V普通形 / Aい / Aな + な / N + の + はずです',
        meaning: 'Chắc chắn là ~ / Đáng lẽ phải là ~ (suy luận logic có cơ sở chắc chắn)',
        formation: 'V普通形 / Aい / Aな + な / N + の + はずです',
        usage: 'Người nói tin chắc một điều dựa trên bằng chứng, lịch trình hoặc quy luật rõ ràng.',
        tip: 'Phủ định tuyệt đối "không thể nào có chuyện ~": ～はずがありません (VD: 忘れるはずがありません).',
        examples: [
          { jp: '田中さんは今日来るはずです。昨日確認しましたから。', vi: 'Chắc chắn hôm nay anh Tanaka sẽ đến, vì hôm qua tôi đã xác nhận rồi.' },
          { jp: '鍵はかばんの中にあるはずです。', vi: 'Chìa khóa chắc chắn là ở trong cặp.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 47,
    youtubeId: 'F0-97_LpojU',
    theme: 'Nghe nói (～そうです) & Có vẻ như / Hình như (～ようです)',
    points: [
      {
        pattern: 'Câu thể thường (V / Aい / Aなだ / Nだ) + そうです',
        meaning: 'Nghe nói là ~ (truyền đạt lại thông tin nghe/đọc từ nguồn khác)',
        formation: 'Thể thường ĐẦY ĐỦ (GIỮ NGUYÊN だ với Aな và N!) + そうです',
        usage: 'Truyền đạt lại thông tin nghe được từ người khác, tivi, báo chí, dự báo thời tiết. Thường đi với 「[Nguồn] によると、〜そうです」.',
        tip: 'ĐỪNG NHẦM với Bài 43: Bài 43 (trông có vẻ) bỏ ます/い/だ (おいしそう); Bài 47 (nghe nói) giữ nguyên thể thường (おいしいそう, 雨だそう)!',
        examples: [
          { jp: '天気予報によると、明日は雪が降るそうです。', vi: 'Theo dự báo thời tiết thì nghe nói ngày mai có tuyết rơi.' },
          { jp: 'あの店のラーメンはとてもおいしいそうです。', vi: 'Nghe nói mì ramen của quán kia ngon lắm.' },
        ],
      },
      {
        pattern: 'V普通形 / Aい / Aな + な / N + の + ようです',
        meaning: 'Có vẻ như ~ / Hình như ~ (phán đoán bằng giác quan, tình huống)',
        formation: 'V普通形 / Aい / Aな + な / N + の + ようです',
        usage: 'Người nói tự quan sát bằng mắt, tai, mũi hoặc bối cảnh xung quanh rồi đưa ra phán đoán chủ quan (thường đi với どうも — hình như).',
        tip: 'Cũng có nghĩa so sánh ví von "giống như N": Nのようです (VD: 本物のようです — giống như đồ thật).',
        examples: [
          { jp: '外は人が傘をさしています。雨が降っているようです。', vi: 'Ngoài kia mọi người đang che ô. Hình như trời đang mưa.' },
          { jp: 'どうも風邪を引いたようです。', vi: 'Hình như tôi bị cảm rồi.' },
        ],
      },
      {
        pattern: '音 / 声 / におい / 味 + が + します',
        meaning: 'Có tiếng / Có giọng / Có mùi / Có vị ~',
        formation: 'Danh từ chỉ cảm giác (giác quan) + がします',
        usage: 'Diễn tả cảm nhận tự nhiên qua thính giác, khứu giác, vị giác.',
        tip: 'Rất hay gặp: いいにおいがします (có mùi thơm), 変な音がします (có tiếng động lạ).',
        examples: [
          { jp: '台所からいいにおいがしますね。', vi: 'Từ trong bếp có mùi thơm quá nhỉ.' },
          { jp: 'エンジンから変な音がします。', vi: 'Từ động cơ phát ra tiếng động lạ.' },
        ],
      },
    ],
  },
  {
    lessonNumber: 48,
    youtubeId: 'TMGEUNjcT1A',
    theme: 'Thể sai khiến (使役形 ～させます) & Xin phép (～させていただけませんか)',
    points: [
      {
        pattern: 'Cách chia thể sai khiến (V使役形)',
        meaning: 'Bắt ai làm ~ / Cho phép ai làm ~',
        formation: 'Nhóm 1: cột い → cột あ + せます (行かせます, 書かせます) | Nhóm 2: bỏ ます + させます (食べさせます) | Nhóm 3: させます, 来させます(こさせます)',
        usage: 'Bề trên (bố mẹ, sếp, thầy cô) yêu cầu hoặc cho phép người dưới làm một hành động nào đó.',
        tip: 'Tất cả động từ thể sai khiến đều chia tiếp như động từ Nhóm 2! (VD: 行かせてください).',
        examples: [
          { jp: '母は子どもに野菜を食べさせます。', vi: 'Mẹ bắt con ăn rau.' },
          { jp: '部長は山田さんを大阪へ出張させました。', vi: 'Trưởng phòng đã cử anh Yamada đi công tác Osaka.' },
        ],
      },
      {
        pattern: 'Trợ từ を vs に trong câu sai khiến',
        meaning: 'Phân biệt đúng trợ từ cho người bị sai khiến',
        formation: 'Với Tự động từ (không có を): Người を + V使役 | Với Tha động từ (đã có Nを): Người に + Nを + V使役',
        usage: 'Quy tắc tránh trùng 2 trợ từ を trong cùng một mệnh đề: nếu động từ gốc đã có tân ngữ を thì người bị sai khiến bắt buộc dùng に.',
        tip: 'VD: 娘を留学させます (tự động từ → を) vs 娘にピアノを習わせます (tha động từ có ピアノを → に).',
        examples: [
          { jp: '子どもを自由に遊ばせます。', vi: 'Tôi cho bọn trẻ chơi tự do.' },
          { jp: '先生は学生にたくさん日本語を話させます。', vi: 'Thầy giáo cho học sinh luyện nói tiếng Nhật thật nhiều.' },
        ],
      },
      {
        pattern: 'V使役て + いただけませんか',
        meaning: 'Xin hãy cho phép tôi được làm ~ được không ạ? (xin phép cực lịch sự)',
        formation: 'Động từ thể sai khiến (chia thể て) + いただけませんか',
        usage: 'Dùng khi xin phép cấp trên, thầy cô cho mình nghỉ phép, về sớm, hoặc thực hiện một việc gì đó (lịch sự hơn ～てもいいですか rất nhiều).',
        tip: 'Câu cửa miệng công sở Nhật: 「明日、休ませていただけませんか。」 (Ngày mai cho tôi xin phép nghỉ được không ạ?).',
        examples: [
          { jp: '気分が悪いので、今日は早く帰らせていただけませんか。', vi: 'Vì tôi thấy không khỏe, hôm nay cho tôi xin phép về sớm được không ạ?' },
          { jp: '少し考えさせていただけませんか。', vi: 'Xin hãy cho tôi thêm chút thời gian suy nghĩ được không ạ?' },
        ],
      },
    ],
  },
  {
    lessonNumber: 49,
    youtubeId: '8ncgbDCSYHg',
    theme: 'Tôn kính ngữ (尊敬語) — Nâng cao hành động của đối phương',
    points: [
      {
        pattern: 'Động từ tôn kính ngữ đặc biệt',
        meaning: 'Nâng cao trực tiếp hành động của bề trên / khách hàng',
        formation: '行きます・来ます・います → いらっしゃいます | 食べます・飲みます → 召し上がります | 言います → おっしゃいます | します → なさいます | 見ます → ご覧になります | 知っています → ご存じです',
        usage: 'Dùng khi chủ ngữ hành động là sếp, thầy cô, khách hàng hoặc người bề trên. KHÔNG BAO GIỜ dùng cho hành động của bản thân!',
        tip: 'Học thuộc 6 cặp vàng này vì xuất hiện gần như 100% trong đề JLPT N4 & giao tiếp đi làm!',
        examples: [
          { jp: '社長は今、会議室にいらっしゃいます。', vi: 'Giám đốc hiện đang ở trong phòng họp ạ.' },
          { jp: '先生、コーヒーを召し上がりませんか。', vi: 'Thầy có dùng một chút cà phê không ạ?' },
        ],
      },
      {
        pattern: 'お + Vます (bỏ ます) + になります',
        meaning: 'Công thức tạo tôn kính ngữ quy tắc cho động từ thường',
        formation: 'お + Động từ Nhóm 1/2 (gốc ます) + になります (VD: 帰ります → お帰りになります, 読みます → お読みになります)',
        usage: 'Áp dụng cho hầu hết các động từ không có dạng tôn kính đặc biệt (trừ động từ gốc 1 âm tiết như 見ます, 寝ます và nhóm 3 します).',
        tip: 'Mức độ lịch sự: Vれます (bị động tôn kính) < おVになります < Tôn kính đặc biệt.',
        examples: [
          { jp: '部長はもうお帰りになりました。', vi: 'Trưởng phòng đã trở về nhà rồi ạ.' },
          { jp: '社長は毎朝新聞をお読みになります。', vi: 'Giám đốc đọc báo mỗi sáng ạ.' },
        ],
      },
      {
        pattern: 'お + Vます (bỏ ます) + ください / ご + N (nhóm 3) + ください',
        meaning: 'Xin mời quý khách / anh chị vui lòng ~ (mời/yêu cầu lịch sự)',
        formation: 'お + V gốc ます + ください (VD: お掛けください, お待ちください) | ご + Danh động từ + ください (VD: ご利用ください)',
        usage: 'Dùng rất phổ biến trên thông báo công cộng, nhà ga, khách sạn và khi tiếp đón khách.',
        tip: 'Gặp hằng ngày ở Nhật: お待ちください (Xin vui lòng đợi), ご注意ください (Xin vui lòng chú ý).',
        examples: [
          { jp: 'どうぞこちらにお掛けください。', vi: 'Xin mời quý khách ngồi ở đây ạ.' },
          { jp: 'エレベーターをご利用ください。', vi: 'Xin vui lòng sử dụng thang máy.' },
        ],
      },
      {
        pattern: 'Thể bị động dùng làm tôn kính ngữ (V受身形)',
        meaning: 'Dạng tôn kính nhẹ, dễ chia cho mọi động từ',
        formation: 'Chia y hệt thể bị động (行かれます, 読まれます, 出席されます)',
        usage: 'Dùng rất phổ biến trong công sở hoặc tin tức khi nói lịch sự về hành động của người khác (nhẹ hơn おVになります).',
        tip: 'Phân biệt với bị động thật dựa vào ngữ cảnh và trợ từ (không có tác nhân に gây hại).',
        examples: [
          { jp: '先生は明日、東京へ行かれます。', vi: 'Ngày mai thầy giáo sẽ đi Tokyo.' },
          { jp: '社長は会議に出席されますか。', vi: 'Giám đốc có tham dự cuộc họp không ạ?' },
        ],
      },
    ],
  },
  {
    lessonNumber: 50,
    youtubeId: 'rQ8VKSF9Qng',
    theme: 'Khiêm nhường ngữ (謙譲語) & Lịch sự ngữ (丁重語)',
    points: [
      {
        pattern: 'Động từ khiêm nhường ngữ đặc biệt',
        meaning: 'Hạ thấp hành động của bản thân (hoặc người nhà/công ty mình) để tôn kính đối phương',
        formation: '行きます・来ます → 参ります | います → おります | 食べます・飲みます・もらいます → いただきます | 言います → 申します | します → いたします | 見ます → 拝見します | 聞きます・行きます(nhà ai) → 伺います | 知っています → 存じております',
        usage: 'Chủ ngữ luôn là BẢN THÂN hoặc phía nội bộ của mình khi nói chuyện với cấp trên/khách hàng.',
        tip: 'Phân biệt cực rõ Bài 49 vs Bài 50: Chủ ngữ là Sếp/Khách → Tôn kính ngữ (Bài 49); Chủ ngữ là Tôi → Khiêm nhường ngữ (Bài 50)!',
        examples: [
          { jp: '来週、大阪へ参ります。', vi: 'Tuần sau tôi sẽ đi Osaka ạ.' },
          { jp: '私はグエンと申します。', vi: 'Tôi tên là Nguyễn ạ.' },
          { jp: 'いただいた資料を拝見しました。', vi: 'Tôi đã đọc tài liệu anh/chị gửi rồi ạ.' },
        ],
      },
      {
        pattern: 'お + Vます (bỏ ます) + します / ご + N (nhóm 3) + します',
        meaning: 'Tôi xin phép làm ~ (giúp / cho đối phương)',
        formation: 'お + V gốc ます + します (VD: お持ちします, お送りします) | ご + Danh động từ + します (VD: ご案内します, ご連絡します)',
        usage: 'Dùng khi bản thân làm một hành động hướng tới hoặc phục vụ cho đối phương (xách hành lý giúp, dẫn đường, liên lạc lại).',
        tip: 'Nhớ phân biệt với Bài 49: おVになります (bề trên làm) vs おVします (tôi làm cho bề trên)!',
        examples: [
          { jp: '重いですね。私がお持ちしましょう。', vi: 'Nặng quá nhỉ. Để tôi xách giúp anh/chị ạ.' },
          { jp: '明日、メールでご連絡いたします。', vi: 'Ngày mai tôi sẽ liên lạc lại qua email ạ.' },
        ],
      },
      {
        pattern: 'でございます / でいらっしゃいます',
        meaning: 'Là ~ (dạng cực trang trọng của です)',
        formation: 'Danh từ + でございます (lịch sự trang trọng) | Người + でいらっしゃいます (tôn kính)',
        usage: 'でございます dùng trong giới thiệu công ty, hướng dẫn khách hàng, phát thanh; でいらっしゃいます dùng khi hỏi/giới thiệu người bề trên.',
        tip: 'Câu nghe điện thoại chuẩn Nhật: 「はい、IMCでございます。」 (Vâng, công ty IMC xin nghe ạ).',
        examples: [
          { jp: 'お手洗いはあちらでございます。', vi: 'Nhà vệ sinh ở phía đằng kia ạ.' },
          { jp: 'あの方が山田社長でいらっしゃいます。', vi: 'Vị kia chính là giám đốc Yamada ạ.' },
        ],
      },
    ],
  },
];

const allLessons = [...LESSONS_PART_1, ...LESSONS_PART_2];

const enrichedLessons = [];
let totalPoints = 0;
let totalExamples = 0;

for (const lesson of allLessons) {
  const enrichedPoints = [];
  for (let i = 0; i < lesson.points.length; i += 1) {
    const pt = lesson.points[i];
    const enrichedExamples = [];
    for (const ex of pt.examples) {
      const reading = await toJapaneseReading(ex.jp);
      enrichedExamples.push({
        jp: ex.jp,
        reading,
        vi: ex.vi,
      });
      totalExamples += 1;
    }
    enrichedPoints.push({
      id: `n4-g-${lesson.lessonNumber}-${i + 1}`,
      order: i + 1,
      pattern: pt.pattern,
      meaning: pt.meaning,
      formation: pt.formation,
      usage: pt.usage,
      tip: pt.tip,
      examples: enrichedExamples,
    });
    totalPoints += 1;
  }

  enrichedLessons.push({
    id: `n4-grammar-${lesson.lessonNumber}`,
    lessonNumber: lesson.lessonNumber,
    title: `Bài ${lesson.lessonNumber}`,
    theme: lesson.theme,
    youtubeId: lesson.youtubeId,
    youtubeUrl: `https://www.youtube.com/watch?v=${lesson.youtubeId}&list=PLbBhikLbVlB39YYHU_4J41fd4ZqtugdJn`,
    points: enrichedPoints,
  });
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(
  OUT_PATH,
  JSON.stringify(
    {
      source: 'Ngữ pháp Minna no Nihongo 2 (Bài 26–50) · Ngọc Tiệp Minato',
      playlistUrl: 'https://www.youtube.com/playlist?list=PLbBhikLbVlB39YYHU_4J41fd4ZqtugdJn',
      lessons: enrichedLessons,
    },
    null,
    2,
  ),
  'utf-8',
);

console.log(`Generated ${enrichedLessons.length} grammar lessons, ${totalPoints} grammar points, ${totalExamples} examples -> ${OUT_PATH}`);
