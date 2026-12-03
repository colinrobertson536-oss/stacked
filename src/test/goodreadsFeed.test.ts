import { describe, expect, it } from "vitest";
import { goodreadsUserId, parseFeed } from "@/lib/goodreadsFeed";

const XML = `<?xml version="1.0"?><rss version="2.0"><channel><title>Sam's bookshelf: read</title>
<item>
  <guid><![CDATA[https://www.goodreads.com/review/show/1?utm_source=rss]]></guid>
  <title><![CDATA[Fourth Wing (The Empyrean, #1)]]></title>
  <book_id>61431922</book_id>
  <book_image_url><![CDATA[https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1701980900l/61431922._SY75_.jpg]]></book_image_url>
  <book_large_image_url><![CDATA[http://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1701980900l/61431922.jpg]]></book_large_image_url>
  <book id="61431922"><num_pages>517</num_pages></book>
  <author_name>Rebecca Yarros</author_name>
  <isbn>1649374046</isbn>
  <user_rating>5</user_rating>
  <user_read_at><![CDATA[Sat, 01 Jun 2024 00:00:00 -0700]]></user_read_at>
  <user_date_added><![CDATA[Tue, 14 May 2024 10:12:00 -0700]]></user_date_added>
  <user_shelves></user_shelves>
  <user_review><![CDATA[Dragons &amp; romance.<br/>Loved it]]></user_review>
</item>
<item>
  <title>Circe</title>
  <book_id>35959740</book_id>
  <book_large_image_url>https://s.gr-assets.com/assets/nophoto/book/111x148.png</book_large_image_url>
  <author_name>Madeline Miller</author_name>
  <isbn></isbn>
  <user_rating>0</user_rating>
  <user_read_at></user_read_at>
  <user_review></user_review>
</item>
</channel></rss>`;

describe("Goodreads shelf feed", () => {
  it("reads books, ratings, dates and reviews", () => {
    const [a, b] = parseFeed(XML);
    expect(a).toMatchObject({
      goodreadsId: "61431922",
      title: "Fourth Wing (The Empyrean, #1)",
      author: "Rebecca Yarros",
      isbn: "1649374046",
      pages: 517,
      rating: 5,
      readAt: "2024-06-01",
    });
    expect(a!.image).toMatch(/^https:/);
    expect(a!.review).toBe("Dragons & romance.\nLoved it");
    expect(b).toMatchObject({
      goodreadsId: "35959740",
      title: "Circe",
      isbn: null,
      image: null,
      rating: null,
      readAt: null,
      review: null,
    });
  });

  it("finds the profile number in a link", () => {
    expect(goodreadsUserId("https://www.goodreads.com/user/show/12345-sam-b")).toBe("12345");
    expect(goodreadsUserId("goodreads.com/review/list/987?shelf=read")).toBe("987");
    expect(goodreadsUserId(" 4242 ")).toBe("4242");
    expect(goodreadsUserId("https://example.com/user/show/1")).toBeNull();
    expect(goodreadsUserId("sam")).toBeNull();
  });
});
