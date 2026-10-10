"""Generate the shared seed dataset used by BOTH the hosted prototype and the
Firebase seed script. Field names here are the canonical Firestore schema.
Run: python3 make_seed.py  ->  seed.json
"""
import json, datetime as dt

TZ = "+13:00"  # Pacific/Auckland (NZDT)
def at(d, h=9, m=0):
    return f"2026-10-{d:02d}T{h:02d}:{m:02d}:00{TZ}"

customers = [
  dict(id="cust-sarah", name="Sarah Mitchell", email="sarah.m@gmail.com", phone="021 555 0198", address="24 Ponsonby Rd", suburb="Ponsonby", city="Auckland", postcode="1011", type="residential", since="2021-03-14", prefs=dict(push=True, sms=True, email=True)),
  dict(id="cust-aroha", name="Aroha Wiremu", email="aroha.w@xtra.co.nz", phone="021 448 2290", address="14 Richmond Rd", suburb="Grey Lynn", city="Auckland", postcode="1021", type="residential", since="2026-10-08", prefs=dict(push=False, sms=True, email=True)),
  dict(id="cust-ben", name="Ben Carter", email="ben@cartercafe.co.nz", phone="022 301 7765", address="391 Remuera Rd", suburb="Remuera", city="Auckland", postcode="1050", type="commercial", since="2022-06-02", prefs=dict(push=True, sms=True, email=True)),
  dict(id="cust-li", name="Li Wei", email="li.wei@outlook.com", phone="021 902 1180", address="8 Dominion Rd", suburb="Mt Eden", city="Auckland", postcode="1024", type="residential", since="2023-01-20", prefs=dict(push=True, sms=False, email=True)),
  dict(id="cust-kiri", name="Kiri Ngata", email="kiri.ngata@gmail.com", phone="027 554 0912", address="51 Church St", suburb="Onehunga", city="Auckland", postcode="1061", type="residential", since="2024-04-11", prefs=dict(push=False, sms=True, email=True)),
  dict(id="cust-tom", name="Tom Hughes", email="tom.h@parnellrentals.nz", phone="021 660 3344", address="77 Parnell Rd", suburb="Parnell", city="Auckland", postcode="1052", type="commercial", since="2020-11-30", prefs=dict(push=True, sms=True, email=True)),
  dict(id="cust-priya", name="Priya Kumar", email="priya.k@gmail.com", phone="021 771 2045", address="3 New North Rd", suburb="Mt Albert", city="Auckland", postcode="1025", type="residential", since="2022-09-05", prefs=dict(push=True, sms=True, email=False)),
  dict(id="cust-jack", name="Jack Dunn", email="jack.dunn@icloud.com", phone="027 210 3391", address="19 Gillies Ave", suburb="Epsom", city="Auckland", postcode="1023", type="residential", since="2025-08-28", prefs=dict(push=False, sms=True, email=True)),
]

technicians = [
  dict(id="tech-james", name="James Tane", initials="JT", role="Senior technician", years=8, zone="Central", phone="021 330 1188", skills=["Washers","Dryers","Dishwashers"], rating=4.9, firstFixRate=0.94, status="on_job", active=True),
  dict(id="tech-hemi", name="Hemi Parata", initials="HP", role="Technician", years=5, zone="East", phone="021 330 4410", skills=["Ovens","Cooktops","Washers"], rating=4.8, firstFixRate=0.90, status="en_route", active=True),
  dict(id="tech-sam", name="Sam Robinson", initials="SR", role="Refrigeration specialist", years=6, zone="South", phone="021 330 7720", skills=["Fridges","Freezers","Heat pumps"], rating=4.7, firstFixRate=0.89, status="available", active=True),
  dict(id="tech-ana", name="Ana Lopez", initials="AL", role="Technician", years=2, zone="West", phone="021 330 9052", skills=["Microwaves","Dishwashers","Washers"], rating=4.8, firstFixRate=0.92, status="off", active=True),
]
T = {t["id"]: t for t in technicians}
C = {c["id"]: c for c in customers}

def job(no, cust, appliance, brand, model, year, fault, code, slots, status, tech=None, confirmed=None, created=at(6,9,14), timeline=None, parts=None, notes=None, photos=0, paid=False):
    c = C[cust]
    return dict(
        id=f"job-{no}", jobNo=f"EA-{no}", customerId=cust, customerName=c["name"], phone=c["phone"],
        address=c["address"], suburb=c["suburb"], appliance=appliance, brand=brand, model=model, year=year,
        fault=fault, errorCode=code, photoCount=photos, photos=[],
        slots=[dict(date=d, window=w) for d, w in slots], confirmedSlot=confirmed,
        technicianId=tech, technicianName=(T[tech]["name"] if tech else None),
        status=status, createdAt=created, updatedAt=created,
        timeline=timeline or [dict(status="new", at=created, by="customer")],
        parts=parts or [], notes=notes or [],
        notify=c["prefs"], payment=dict(status="paid" if paid else "unpaid", callOut=89),
    )

jobs = [
  job(1036, "cust-tom", "Microwave", "Panasonic", "NN-ST67JS", 2021, "No power — display dead, fuse checked.", "", [("2026-10-06","3:00 – 5:00 pm")], "completed", "tech-hemi", dict(date="2026-10-06", window="3:00 – 5:00 pm"), at(5,10,2),
      [dict(status="new",at=at(5,10,2),by="customer"),dict(status="assigned",at=at(5,11,15),by="office"),dict(status="in_progress",at=at(6,15,10),by="tech-hemi"),dict(status="completed",at=at(6,16,5),by="tech-hemi")],
      [dict(name="Door interlock switch",qty=1,unit=38),dict(name="Labour (0.5 h)",qty=1,unit=25)], [], 2, True),
  job(1039, "cust-kiri", "Fridge", "Fisher & Paykel", "E402B", 2018, "Loud clicking from the compressor, fridge warming up.", "", [("2026-10-08","9:00 – 11:00 am")], "awaiting_parts", "tech-sam", dict(date="2026-10-08", window="9:00 – 11:00 am"), at(4,8,40),
      [dict(status="new",at=at(4,8,40),by="customer"),dict(status="assigned",at=at(4,9,5),by="office"),dict(status="in_progress",at=at(6,9,20),by="tech-sam"),dict(status="awaiting_parts",at=at(6,10,30),by="tech-sam")],
      [dict(name="Compressor start relay",qty=1,unit=64)], [dict(by="Sam Robinson",at=at(6,10,30),text="Start relay failed. Ordered from supplier — ETA 2 days. Deposit not required.")], 3),
  job(1042, "cust-sarah", "Washing machine", "Fisher & Paykel", "WH8560P2", 2019, "Machine stops mid-cycle and won’t drain. Water stays in the drum and the display shows error code E21. Started 3 days ago after a heavy load of towels.", "E21", [("2026-10-07","10:00 am – 12:00 pm")], "in_progress", "tech-james", dict(date="2026-10-07", window="10:00 am – 12:00 pm"), at(6,9,14),
      [dict(status="new",at=at(6,9,14),by="customer"),dict(status="assigned",at=at(6,9,32),by="office"),dict(status="in_progress",at=at(7,10,24),by="tech-james")],
      [dict(name="Drain pump (DP-2210)",qty=1,unit=95),dict(name="Labour (1 h)",qty=1,unit=50)],
      [dict(by="Mere Rangi",at=at(6,9,32),text="Assigned to James (washers specialist). Customer prefers SMS. Side gate code 4821."),dict(by="James Tane",at=at(7,10,41),text="Drain pump impeller jammed with a sock — replacing pump as bearing is also worn. Customer approved quote on site.")], 4),
  job(1045, "cust-li", "Oven", "Westinghouse", "WVE615S", 2017, "Bake element not heating; grill works fine.", "", [("2026-10-08","12:00 – 2:00 pm")], "assigned", "tech-hemi", dict(date="2026-10-08", window="12:00 – 2:00 pm"), at(7,14,20),
      [dict(status="new",at=at(7,14,20),by="customer"),dict(status="assigned",at=at(7,15,2),by="office")], [], [], 2),
  job(1047, "cust-ben", "Dishwasher", "Bosch", "SMS4HTI45", 2021, "Showing E15 and water pooling under the unit.", "E15", [("2026-10-09","8:00 – 10:00 am"),("2026-10-09","12:00 – 2:00 pm"),("2026-10-10","8:00 – 10:00 am")], "new", created=at(7,17,45), photos=3),
  job(1048, "cust-aroha", "Fridge", "Samsung", "SRF5300", 2024, "Fridge compartment warm, freezer is fine.", "", [("2026-10-08","2:00 – 4:00 pm"),("2026-10-09","8:00 – 10:00 am"),("2026-10-09","12:00 – 2:00 pm")], "new", created=at(8,8,2), photos=3),
]

def img(k): return k
products = [
  dict(id="prod-fp-wh8560", name="Fisher & Paykel 8kg Front Loader", brand="Fisher & Paykel", sku="WH8560P2", category="Washing machines", condition="new", price=1149, rrp=1399, stock=6, published=True, rating=4.8, reviews=126, imageKey="prod-washer-front",
       specs={"Capacity":"8 kg","Spin speed":"1400 rpm","Energy rating":"4.5 stars","Water rating":"4 stars · 64 L per wash","Dimensions":"850 × 600 × 640 mm","Warranty":"5 years parts & labour"},
       description="Quiet, efficient front loader with steam refresh and 14 wash programmes."),
  dict(id="prod-lg-tl9", name="LG 9kg Top Loader", brand="LG", sku="WTG9032WF-R", category="Washing machines", condition="refurbished", price=849, rrp=1099, stock=2, published=True, rating=4.5, reviews=63, imageKey="prod-washer-top",
       specs={"Capacity":"9 kg","Spin speed":"740 rpm","Energy rating":"3 stars","Warranty":"2 years Easy Appliances"}, description="Certified refurbished top loader, fully tested by our technicians."),
  dict(id="prod-sam-fd520", name="Samsung 520L French Door Fridge", brand="Samsung", sku="SRF5300SD", category="Fridges & freezers", condition="new", price=1899, rrp=2299, stock=4, published=True, rating=4.7, reviews=88, imageKey="prod-fridge-french",
       specs={"Capacity":"520 L","Energy rating":"4 stars","Ice & water":"Internal dispenser","Warranty":"5 years"}, description="Spacious French door fridge with twin cooling and a bottom-mount freezer drawer."),
  dict(id="prod-haier-tm340", name="Haier 340L Top Mount Fridge", brand="Haier", sku="HRF340-R", category="Fridges & freezers", condition="refurbished", price=699, rrp=949, stock=1, published=True, rating=4.4, reviews=35, imageKey="prod-fridge-topmount",
       specs={"Capacity":"340 L","Energy rating":"3.5 stars","Warranty":"2 years Easy Appliances"}, description="Reliable top-mount fridge, refurbished and re-gassed in our Penrose workshop."),
  dict(id="prod-bosch-s4", name="Bosch Series 4 Dishwasher", brand="Bosch", sku="SMS4HTI45-R", category="Dishwashers", condition="refurbished", price=649, rrp=1099, stock=3, published=True, rating=4.6, reviews=41, imageKey="prod-dishwasher",
       specs={"Place settings":"13","Energy rating":"4 stars","Noise":"44 dB","Warranty":"2 years Easy Appliances"}, description="Quiet freestanding dishwasher with half-load and eco programmes."),
  dict(id="prod-west-60", name="Westinghouse 60cm Wall Oven", brand="Westinghouse", sku="WVE6515DD-R", category="Ovens & cooktops", condition="refurbished", price=899, rrp=1299, stock=2, published=True, rating=4.9, reviews=57, imageKey="prod-oven",
       specs={"Capacity":"80 L","Functions":"8 cooking functions","Cleaning":"Pyrolytic","Warranty":"2 years Easy Appliances"}, description="Multi-function built-in oven with easy-clean enamel."),
  dict(id="prod-pana-32", name="Panasonic 32L Inverter Microwave", brand="Panasonic", sku="NN-ST67JS", category="Microwaves", condition="new", price=329, rrp=399, stock=9, published=True, rating=4.8, reviews=92, imageKey="prod-microwave",
       specs={"Capacity":"32 L","Power":"1200 W inverter","Auto programs":"18","Warranty":"2 years"}, description="Inverter microwave for even heating and gentle defrosting."),
]
P = {p["id"]: p for p in products}

def order(no, cust, items, created, ful, inst=0, delivery=0):
    c = C[cust]
    its = [dict(productId=pid, name=P[pid]["name"], qty=q, price=P[pid]["price"], imageKey=P[pid]["imageKey"]) for pid, q in items]
    sub = sum(i["qty"]*i["price"] for i in its)
    return dict(id=f"order-{no}", orderNo=f"SO-{no}", customerId=cust, customerName=c["name"], items=its, subtotal=sub, delivery=delivery, installation=inst,
                total=sub+delivery+inst, address=f'{c["address"]}, {c["suburb"]}, {c["city"]} {c["postcode"]}', deliveryOption="standard",
                payment=dict(status="paid", method="card", provider="stripe"), fulfilment=ful, createdAt=created)
orders = [
  order(2315, "cust-aroha", [("prod-fp-wh8560",1)], at(2,11,20), "delivered", 79),
  order(2316, "cust-li", [("prod-haier-tm340",1)], at(3,15,4), "packed"),
  order(2317, "cust-tom", [("prod-west-60",1)], at(4,9,48), "out_for_delivery", 79),
  order(2318, "cust-sarah", [("prod-pana-32",1)], at(5,19,12), "delivered"),
  order(2319, "cust-jack", [("prod-lg-tl9",1)], at(6,13,30), "new", 79),
  order(2320, "cust-priya", [("prod-sam-fd520",1)], at(8,8,12), "new"),
  order(2321, "cust-ben", [("prod-bosch-s4",1)], at(8,9,5), "new", 79),
]

def msg(i, when, ch, cust, text, job=None, orderNo=None, status="delivered", template="manual"):
    c = C[cust]
    return dict(id=f"msg-{i:03d}", at=when, channel=ch, customerId=cust, recipient=c["name"],
                to=(c["email"] if ch=="email" else c["phone"]), jobNo=job, orderNo=orderNo, template=template, text=text, status=status)
messages = [
  msg(1, at(6,9,14), "email", "cust-sarah", "We’ve received your request EA-1042 and 4 photos.", "EA-1042", template="booking_received"),
  msg(2, at(6,9,32), "push", "cust-sarah", "James Tane will handle job EA-1042.", "EA-1042", status="opened", template="technician_assigned"),
  msg(3, at(6,15,12), "email", "cust-sarah", "Appointment confirmed: Tue 7 Oct, 10:00 am – 12:00 pm.", "EA-1042", status="opened", template="appointment_confirmed"),
  msg(4, at(7,9,58), "sms", "cust-sarah", "Your technician James is about 20 minutes away.", "EA-1042", template="technician_en_route"),
  msg(5, at(7,10,24), "push", "cust-sarah", "James has started work on your washing machine.", "EA-1042", status="opened", template="status_change"),
  msg(6, at(6,10,30), "email", "cust-kiri", "Parts update: compressor relay arriving in 2 days.", "EA-1039", status="opened", template="parts_eta"),
  msg(7, at(6,16,5), "email", "cust-tom", "Job EA-1036 completed — your invoice is attached.", "EA-1036", status="opened", template="job_completed"),
  msg(8, at(7,15,2), "push", "cust-li", "Hemi has been assigned to your oven repair.", "EA-1045", template="technician_assigned"),
  msg(9, at(7,17,45), "sms", "cust-ben", "We’ve received request EA-1047 — we’ll confirm a time within 30 minutes.", "EA-1047", template="booking_received"),
  msg(10, at(8,8,2), "sms", "cust-aroha", "We’ve received request EA-1048 — we’ll confirm a time within 30 minutes.", "EA-1048", template="booking_received"),
  msg(11, at(7,18,0), "sms", "cust-jack", "Reminder: delivery of order SO-2319 tomorrow 8–10 am.", None, "SO-2319", status="failed", template="delivery_reminder"),
  msg(12, at(8,9,5), "email", "cust-ben", "Order SO-2321 confirmed — paid $728.00 via Stripe.", None, "SO-2321", template="order_confirmed"),
]

settings = dict(id="business", name="Easy Appliances Ltd", gst="123-456-789", phone="09 555 0123", email="help@easyappliances.co.nz",
                address="18 Station Rd, Penrose, Auckland 1061", hours="Mon–Sat · 8 am – 6 pm", callOutFee=89, installationFee=79,
                freeDeliveryOver=500, expressDelivery=49)

seed = dict(customers=customers, technicians=technicians, jobs=jobs, products=products, orders=orders, messages=messages, settings=[settings])
json.dump(seed, open(__file__.replace("make_seed.py","seed.json"),"w"), indent=1, ensure_ascii=False)
print({k: len(v) for k, v in seed.items()})
