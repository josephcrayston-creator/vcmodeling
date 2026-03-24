"use client"

import { Droppable, Draggable } from "@hello-pangea/dnd"
import CompanyCard, { type CompanyData } from "./CompanyCard"

interface PipelineColumnProps {
  stageKey: string
  label: string
  companies: CompanyData[]
  colorClass: string
  onCardClick: (company: CompanyData) => void
}

export default function PipelineColumn({
  stageKey, label, companies, colorClass, onCardClick,
}: PipelineColumnProps) {
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-black">{label}</h2>
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F3F3F3] px-1.5 text-[11px] font-medium text-[#717e92]">
            {companies.length}
          </span>
        </div>
      </div>

      <Droppable droppableId={stageKey}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`rounded-xl p-2 min-h-[120px] transition-colors duration-200 ${colorClass} ${snapshot.isDraggingOver ? "ring-1 ring-black/20 bg-black/5" : ""}`}
          >
            <div className="space-y-2">
              {companies.map((company, index) => (
                <Draggable key={company.id} draggableId={company.id} index={index}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      {...provided.dragHandleProps}
                      className={snapshot.isDragging ? "opacity-80 rotate-1" : ""}
                    >
                      <CompanyCard
                        company={company}
                        onClick={() => onCardClick(company)}
                      />
                    </div>
                  )}
                </Draggable>
              ))}
            </div>
            {provided.placeholder}

            {companies.length === 0 && (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <p className="text-xs text-[#717e92]">No companies</p>
                <p className="text-[11px] text-[#717e92]/60 mt-0.5">Drag cards here</p>
              </div>
            )}
          </div>
        )}
      </Droppable>
    </div>
  )
}
