import { expect, it } from '@jest/globals';
import { ProductSession } from './product-session';

it('measures a single foreground session across confirmed feed visits', () => {
  let next = 0;
  const session = new ProductSession(() => String(++next));
  expect(session.seen('pods', 1000)).toBeUndefined();
  session.setActive(true, 2000);
  expect(session.seen('pods', 3000)?.id).toBe('1');
  expect(session.seen('news', 4000)).toBeUndefined();
  expect(session.setActive(false, 6000)).toMatchObject({ id: '1', mask: 3, duration: 3000 });
  expect(session.seen('news', 7000)).toBeUndefined();
  session.setActive(true, 8000);
  expect(session.seen('news', 9000)?.id).toBe('2');
  expect(session.close(10000)).toMatchObject({ id: '2', mask: 2, duration: 1000 });
  expect(session.close(10001)).toBeUndefined();
});
