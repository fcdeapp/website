// macOS PDFKit regression check: PDF + public-text proof captured before printing.
import Foundation
import PDFKit
struct QuestionProof: Decodable { let id: String; let n: String; let parts: [String] }
struct Proof: Decodable { let count: Int; let tokens: [QuestionProof] }
func normalized(_ text: String) -> String {
    text.precomposedStringWithCompatibilityMapping.filter { !$0.isWhitespace }
        .replacingOccurrences(of: "−", with: "-").replacingOccurrences(of: "–", with: "-")
        .replacingOccurrences(of: "µ", with: "μ")
}
guard CommandLine.arguments.count == 3 else { fatalError("Usage: swift verify-exam-pdf.swift file.pdf proof.json") }
let proof = try JSONDecoder().decode(Proof.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2])))
guard let pdf = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])), pdf.pageCount > 0 else { fatalError("PDF could not be read") }
let text = normalized(pdf.string ?? "")
var missing: [String] = []
var checked = 0
if proof.count != proof.tokens.count || Set(proof.tokens.map { $0.id }).count != proof.count { missing.append("Question identity/count mismatch") }
for question in proof.tokens {
    for part in question.parts where !normalized(part).isEmpty {
        checked += 1
        if !text.contains(normalized(part)) { missing.append("\(question.n) \(part.prefix(100))") }
    }
}
if !missing.isEmpty { FileHandle.standardError.write(Data((missing.joined(separator: "\n") + "\n").utf8)); exit(1) }
print("PDF: \(pdf.pageCount) pages, \(proof.count) questions, \(checked) text segments preserved. SVG geometry requires the browser audit and visual review.")
