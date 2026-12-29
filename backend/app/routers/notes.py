import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..ai_engine import summarize_note
from ..analytics import serialize_note
from ..auth import get_current_user
from ..database import get_db
from ..models import Note, User
from ..schemas import NoteCreate, NoteOut, NoteSummaryResponse, NoteUpdate

router = APIRouter(prefix="/api/notes", tags=["Notes"])


@router.get("", response_model=list[NoteOut])
def list_notes(
    search: Optional[str] = Query(None, max_length=120),
    tag: Optional[str] = Query(None, max_length=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Note).filter(Note.user_id == current_user.id)
    if tag and tag.lower() != "all":
        q = q.filter(Note.tag == tag)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(or_(Note.title.ilike(term), Note.content.ilike(term)))
    notes = q.order_by(Note.pinned.desc(), Note.updated_at.desc()).all()
    return [serialize_note(n) for n in notes]


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(
    payload: NoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = Note(
        user_id=current_user.id,
        title=payload.title.strip(),
        content=payload.content,
        tag=payload.tag.strip() or "General",
        pinned=payload.pinned,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return serialize_note(note)


@router.patch("/{note_id}", response_model=NoteOut)
def update_note(
    note_id: int,
    payload: NoteUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")

    if payload.title is not None:
        note.title = payload.title.strip()
    if payload.content is not None:
        note.content = payload.content
    if payload.tag is not None:
        note.tag = payload.tag.strip() or "General"
    if payload.pinned is not None:
        note.pinned = payload.pinned

    db.commit()
    db.refresh(note)
    return serialize_note(note)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    db.delete(note)
    db.commit()


@router.post("/{note_id}/summarize", response_model=NoteSummaryResponse)
async def summarize_existing_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")

    result = await summarize_note(note.title, note.content)
    note.ai_summary = result.summary
    note.action_items_json = json.dumps(result.action_items)
    db.commit()
    return result
