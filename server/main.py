import os
from datetime import datetime, timedelta, date
from typing import List, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from passlib.context import CryptContext
from sqlalchemy import create_engine, Column, Integer, String, ForeignKey, Enum, Text, TIMESTAMP, Date
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship
from jose import jwt

# --- 1. CONFIG & ENV ---
load_dotenv()
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")
DB_HOST = os.getenv("DB_HOST")
DB_PORT = os.getenv("DB_PORT")
DB_NAME = os.getenv("DB_NAME")

SECRET_KEY = os.getenv("JWT_SECRET", "fivecare_secret")
ALGORITHM = "HS256"

DATABASE_URL = f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args={"ssl": {}})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

# --- 2. DATABASE MODELS ---
class Staff(Base):
    __tablename__ = "staff"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100))
    email = Column(String(100), unique=True)
    password_hash = Column(String(255))
    role = Column(Enum('doctor', 'nurse', 'admin'))

class Patient(Base):
    __tablename__ = "patients"
    id = Column(String(20), primary_key=True, index=True)
    first_name = Column(String(50))
    last_name = Column(String(50))
    gender = Column(Enum('Male', 'Female', 'Other'))
    dob = Column(Date)
    created_at = Column(TIMESTAMP, default=datetime.utcnow)

class Booking(Base):
    __tablename__ = "bookings"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(String(20), ForeignKey("patients.id", ondelete="CASCADE"))
    status = Column(Enum('Waiting', 'Completed'), default='Waiting')
    booked_at = Column(TIMESTAMP, default=datetime.utcnow)
    doctor_id = Column(Integer, nullable=True)
    patient = relationship("Patient")

class MedicalRecord(Base):
    __tablename__ = "medical_records"
    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id"))
    patient_id = Column(String(20), ForeignKey("patients.id", ondelete="CASCADE"))
    doctor_id = Column(Integer, ForeignKey("staff.id"))
    complaint = Column(Text)
    diagnosis = Column(Text)
    medication = Column(Text)
    created_at = Column(TIMESTAMP, default=datetime.utcnow)
    patient = relationship("Patient")

# --- 3. PYDANTIC SCHEMAS ---
class LoginRequest(BaseModel):
    email: str
    password: str

class PatientCreate(BaseModel):
    first_name: str
    last_name: str
    gender: str
    dob: date

class RecordCreate(BaseModel):
    booking_id: int
    patient_id: str
    doctor_id: int
    complaint: str
    diagnosis: str
    medication: str

class BookingCreate(BaseModel):
    patient_id: str

# --- 4. APP SETUP ---
app = FastAPI(title="FiveCare Hospital API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- 5. STARTUP SEEDING (FIXED) ---
@app.on_event("startup")
def seed_staff():
    db = SessionLocal()
    # Seed Front Desk
    if not db.query(Staff).filter(Staff.email == "frontdesk@gmail.com").first():
        db.add(Staff(full_name="Front Desk Officer", email="frontdesk@gmail.com", password_hash=pwd_context.hash("password123"), role="nurse"))
        db.commit()
    
    # Force update Doctor name to Dr. AbdulMalik to fix the bug
    doctor = db.query(Staff).filter(Staff.email == "doctor@gmail.com").first()
    if not doctor:
        db.add(Staff(full_name="Dr. AbdulMalik", email="doctor@gmail.com", password_hash=pwd_context.hash("password123"), role="doctor"))
        db.commit()
    elif doctor.full_name != "Dr. AbdulMalik":
        doctor.full_name = "Dr. AbdulMalik"
        db.commit()
    db.close()

# --- 6. ENDPOINTS ---

@app.post("/api/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(Staff).filter(Staff.email == req.email).first()
    if not user or not pwd_context.verify(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = jwt.encode({"sub": user.email, "role": user.role, "id": user.id, "exp": datetime.utcnow() + timedelta(hours=8)}, SECRET_KEY, algorithm=ALGORITHM)
    return {"access_token": token, "user": {"id": user.id, "name": user.full_name, "role": user.role}}

@app.get("/api/patients")
def get_all_patients(db: Session = Depends(get_db)):
    return db.query(Patient).order_by(Patient.created_at.desc()).all()

@app.post("/api/patients")
def register_patient(req: PatientCreate, db: Session = Depends(get_db)):
    last_patient = db.query(Patient).order_by(Patient.created_at.desc()).first()
    if last_patient:
        last_num = int(last_patient.id.split('-')[1])
        new_id = f"FCH-{last_num + 1}"
    else:
        new_id = "FCH-1001"
        
    new_patient = Patient(
        id=new_id, first_name=req.first_name, last_name=req.last_name, 
        gender=req.gender, dob=req.dob
    )
    db.add(new_patient)
    db.commit()
    db.refresh(new_patient)
    return new_patient

@app.delete("/api/patients/{patient_id}")
def delete_patient(patient_id: str, db: Session = Depends(get_db)):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    db.delete(patient)
    db.commit()
    return {"message": "Patient record terminated successfully"}

@app.post("/api/bookings")
def create_booking(req: BookingCreate, db: Session = Depends(get_db)):
    new_booking = Booking(patient_id=req.patient_id, status="Waiting")
    db.add(new_booking)
    db.commit()
    return {"message": "Patient booked with doctor successfully"}

@app.get("/api/doctor/bookings")
def get_doctor_bookings(db: Session = Depends(get_db)):
    bookings = db.query(Booking).filter(Booking.status == "Waiting").order_by(Booking.booked_at.asc()).all()
    result = []
    for b in bookings:
        result.append({
            "booking_id": b.id,
            "patient_id": b.patient_id,
            "patient_name": f"{b.patient.first_name} {b.patient.last_name}",
            "booked_at": b.booked_at
        })
    return result

@app.get("/api/doctor/treated")
def get_treated_patients(db: Session = Depends(get_db)):
    treated = db.query(Booking).filter(Booking.status == "Completed").order_by(Booking.booked_at.desc()).all()
    result = []
    for b in treated:
        record = db.query(MedicalRecord).filter(MedicalRecord.booking_id == b.id).first()
        result.append({
            "booking_id": b.id,
            "patient_id": b.patient_id,
            "patient_name": f"{b.patient.first_name} {b.patient.last_name}",
            "treated_at": record.created_at if record else b.booked_at,
            "diagnosis": record.diagnosis if record else "N/A"
        })
    return result

@app.post("/api/records")
def create_record(req: RecordCreate, db: Session = Depends(get_db)):
    new_record = MedicalRecord(
        booking_id=req.booking_id, patient_id=req.patient_id, doctor_id=req.doctor_id,
        complaint=req.complaint, diagnosis=req.diagnosis, medication=req.medication
    )
    db.add(new_record)
    
    booking = db.query(Booking).filter(Booking.id == req.booking_id).first()
    if booking:
        booking.status = "Completed"
        booking.doctor_id = req.doctor_id
    
    db.commit()
    return {"message": "Record saved and patient attended to"}

@app.get("/api/records/{patient_id}")
def get_patient_records(patient_id: str, db: Session = Depends(get_db)):
    records = db.query(MedicalRecord).filter(MedicalRecord.patient_id == patient_id).order_by(MedicalRecord.created_at.desc()).all()
    result = []
    for r in records:
        doctor = db.query(Staff).filter(Staff.id == r.doctor_id).first()
        result.append({
            "id": r.id, "complaint": r.complaint, "diagnosis": r.diagnosis, 
            "medication": r.medication, "date": r.created_at,
            "doctor_name": doctor.full_name if doctor else "Unknown"
        })
    return result

@app.get("/")
def root():
    return {"status": "FiveCare Hospital API is running!"}