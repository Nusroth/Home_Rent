import bcrypt from 'bcryptjs';

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const notFuture = (d) => (d > new Date() ? new Date() : d);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function billItems(f) {
  return [
    ['Base rent', f.rent], ['Maintenance', f.maintenance], ['Service charge', f.service],
    ['Elevator', f.elevator], ['Security', f.security], ['Society fee', f.society],
  ].filter(([, v]) => v > 0).map(([label, amount]) => ({ label, amount }));
}

// Runs on every cold start; only inserts when the database is empty.
export async function seed(q) {
  const [{ n }] = await q(`SELECT count(*)::int AS n FROM users WHERE role='admin'`);
  if (n > 0) return;

  const email = (process.env.ADMIN_EMAIL || 'admin@hrms.com').toLowerCase();
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10);
  const [admin] = await q(
    `INSERT INTO users (role,name,email,phone,password_hash) VALUES ('admin',$1,$2,$3,$4) RETURNING id`,
    [process.env.ADMIN_NAME || 'Admin', email, '+880 1700 000000', hash],
  );

  if (process.env.SEED_DEMO === 'false') return;

  // ---- demo building: 6 floors, two flats per floor ----
  const tenants = [
    ['Sabbir Hossain', '+880 1711 204512', 'sabbir@example.com', '123456'],
    ['Niha Rahman', '+880 1819 330021', 'niha@example.com', '482915'],
    ['Tanvir Ahmed', '+880 1922 118734', null, '730264'],
    ['Farzana Akter', '+880 1611 452290', 'farzana@example.com', '519387'],
    ['Rafiqul Islam', '+880 1712 875540', null, '264801'],
    ['Mitu Chowdhury', '+880 1555 901233', 'mitu@example.com', '905172'],
    ['Arif Khan', '+880 1313 640078', null, '368450'],
    ['Sumaiya Begum', '+880 1717 220945', 'sumaiya@example.com', '841639'],
    ['Imran Kabir', '+880 1886 409117', null, '157208'],
  ];
  const flats = [];
  let t = 0;
  for (let floor = 1; floor <= 6; floor++) {
    for (const side of ['A', 'B']) {
      const big = side === 'A';
      const f = {
        name: `${floor}${side}`, number: `${floor}0${side === 'A' ? 1 : 2}`, floor,
        area: big ? 1350 : 1080, bedrooms: big ? 3 : 2,
        rent: (big ? 22000 : 17000) + floor * 500, maintenance: 1500, service: 800,
        elevator: floor > 2 ? 500 : 0, security: 600, society: 300,
      };
      const occupied = !(floor === 6 && side === 'B') && !(floor === 3 && side === 'B') && t < tenants.length;
      const status = floor === 5 && side === 'B' ? 'repair' : occupied ? 'booked' : 'available';
      const [row] = await q(
        `INSERT INTO flats (name,number,floor,area,bedrooms,status,rent,maintenance,service,elevator,security,society)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [f.name, f.number, f.floor, f.area, f.bedrooms, status === 'repair' ? 'repair' : status,
          f.rent, f.maintenance, f.service, f.elevator, f.security, f.society],
      );
      if (status === 'booked') {
        const [name, phone, mail, code] = tenants[t++];
        const moveIn = addMonths(new Date(), -(4 + (t % 9)));
        const [u] = await q(
          `INSERT INTO users (role,name,email,phone,login_code,flat_id,move_in) VALUES ('tenant',$1,$2,$3,$4,$5,$6) RETURNING id`,
          [name, mail, phone, code, row.id, ymd(moveIn)],
        );
        await q(`UPDATE flats SET tenant_id=$1 WHERE id=$2`, [u.id, row.id]);
        row.tenant_id = u.id;
      }
      flats.push(row);
    }
  }

  // ---- bills and payments for the last 4 months ----
  const now = new Date();
  let receipt = 1000;
  for (let back = 3; back >= 0; back--) {
    const m = addMonths(now, -back);
    const key = monthKey(m);
    const due = `${key}-10`;
    for (const [i, f] of flats.entries()) {
      if (!f.tenant_id) continue;
      const items = billItems(f);
      const total = items.reduce((s, x) => s + x.amount, 0);
      let status = 'paid';
      if (back === 0) status = i % 3 === 0 ? 'unpaid' : i % 4 === 1 ? 'cash_requested' : 'paid';
      if (back === 1 && i === 4) status = 'unpaid';
      const paidAt = notFuture(new Date(m.getFullYear(), m.getMonth(), 1 + (i % 4), 11));
      const [b] = await q(
        `INSERT INTO bills (flat_id,tenant_id,month,items,total,due_date,status,paid_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [f.id, f.tenant_id, key, JSON.stringify(items), total, due, status, status === 'paid' ? paidAt.toISOString() : null],
      );
      if (status === 'paid') {
        const method = ['online', 'bkash', 'cash', 'bank'][i % 4];
        receipt++;
        await q(
          `INSERT INTO payments (receipt_no,bill_id,tenant_id,amount,method,reference,received_by,created_at) VALUES ('HR-' || nextval('receipt_seq'),$1,$2,$3,$4,$5,$6,$7)`,
          [b.id, f.tenant_id, total, method, method === 'cash' ? null : `TXN${700000 + receipt}`, admin.id, paidAt.toISOString()],
        );
      }
    }
  }

  // ---- expenses ----
  const cats = [['Generator diesel', 'utilities', 9500], ['Lift servicing', 'repairs', 6000], ['Guard salary', 'staff', 14000],
    ['Cleaner salary', 'staff', 8000], ['Common area electricity', 'utilities', 7200], ['Water pump repair', 'repairs', 3500]];
  for (let back = 3; back >= 0; back--) {
    const m = addMonths(now, -back);
    for (const [i, [title, category, amount]] of cats.entries()) {
      if (back === 0 && i > 3) continue;
      const day = ymd(notFuture(new Date(m.getFullYear(), m.getMonth(), 2 + i * 3, 12)));
      await q(`INSERT INTO expenses (title,category,amount,spent_on) VALUES ($1,$2,$3,$4)`, [title, category, amount + back * 150, day]);
    }
  }

  // ---- maintenance requests ----
  const byFlat = (name) => flats.find((f) => f.name === name);
  const reqs = [
    ['2A', 'Leaking faucet', 'The kitchen faucet keeps dripping even when it is fully closed.', 'normal', 'received'],
    ['2B', 'AC not cooling', 'The living room AC runs but does not cool the room.', 'urgent', 'in_progress'],
    ['4A', 'Broken light fixture', 'Ceiling light in the dining room flickers and then goes off.', 'low', 'received'],
    ['1B', 'Bathroom door lock', 'The lock on the bathroom door is stuck.', 'normal', 'done'],
  ];
  for (const [fname, title, desc, priority, status] of reqs) {
    const f = byFlat(fname);
    if (!f?.tenant_id) continue;
    await q(
      `INSERT INTO maintenance (tenant_id,flat_id,title,description,priority,status,admin_note) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [f.tenant_id, f.id, title, desc, priority, status, status === 'done' ? 'Lock replaced by the caretaker.' : status === 'in_progress' ? 'Technician booked for Saturday.' : null],
    );
  }

  // ---- notices ----
  await q(`INSERT INTO notifications (title,message,type,created_by) VALUES ($1,$2,'notice',$3)`,
    ['Water supply off on Friday', 'The water tank will be cleaned this Friday from 10 am to 2 pm. Please store water the night before.', admin.id]);
  await q(`INSERT INTO notifications (title,message,type,created_by) VALUES ($1,$2,'bill',$3)`,
    ['Rent due by the 10th', `This month's bill is ready in your portal. Please pay by the 10th to avoid a late reminder.`, admin.id]);

  for (const [kind, text] of [
    ['tenant', 'Sabbir Hossain moved into flat 1A'],
    ['payment', 'Niha Rahman paid this month\'s bill online'],
    ['maintenance', 'New request: AC not cooling in flat 2B'],
  ]) await q(`INSERT INTO activity (kind,text) VALUES ($1,$2)`, [kind, text]);
}
