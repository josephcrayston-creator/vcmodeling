"use client"

import { Droppable, Draggable } from "@hello-pangea/dnd"
import GuestCard, { type GuestData } from "./GuestCard"

interface PodcastColumnProps {
  stageKey: string
  label: string
  guests: GuestData[]
  onCardClick: (guest: GuestData) => void
}

export default function PodcastColumn({
  stageKey, label, guests, onCardClick,
}: PodcastColumnProps) {
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-black uppercase tracking-wide">{label}</h2>
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F3F3F3] px-1.5 text-[11px] font-medium text-[#717e92]">
            {guests.length}
          </span>
        </div>
      </div>

      <Droppable droppableId={stageKey}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`rounded-xl p-2 min-h-[120px] transition-colors duration-200 bg-[#F9FAFB] ${snapshot.isDraggingOver ? "ring-1 ring-black/20 bg-black/5" : ""}`}
          >
            <div className="space-y-2">
              {guests.map((guest, index) => (
                <Draggable key={guest.id} draggableId={guest.id} index={index}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      {...provided.dragHandleProps}
                      className={snapshot.isDragging ? "opacity-80 rotate-1" : ""}
                    >
                      <GuestCard
                        guest={guest}
                        onClick={() => onCardClick(guest)}
                      />
                    </div>
                  )}
                </Draggable>
              ))}
            </div>
            {provided.placeholder}

            {guests.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="h-10 w-10 rounded-full bg-[#F3F3F3] flex items-center justify-center mb-3">
                  <span className="text-lg text-[#717e92]">∅</span>
                </div>
                <p className="text-xs text-[#717e92]">No guests</p>
                <p className="text-xs text-[#717e92] mt-0.5">Drag cards here</p>
              </div>
            )}
          </div>
        )}
      </Droppable>
    </div>
  )
}
