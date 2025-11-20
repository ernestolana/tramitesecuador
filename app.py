import json
import os
from flask import Flask, render_template, request, redirect, url_for, jsonify, abort


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, 'tasks.json')


def load_tasks():
    """Load tasks from the JSON file."""
    if not os.path.exists(DATA_PATH):
        return []
    with open(DATA_PATH, 'r', encoding='utf-8') as f:
        return json.load(f)


def save_tasks(tasks):
    """Save tasks to the JSON file."""
    with open(DATA_PATH, 'w', encoding='utf-8') as f:
        json.dump(tasks, f, ensure_ascii=False, indent=2)


app = Flask(__name__)


@app.route('/')
def index():
    """Render the user-facing search page."""
    return render_template('index.html')


@app.route('/api/tasks')
def get_tasks():
    """Return the list of tasks as JSON for client-side search."""
    tasks = load_tasks()
    return jsonify(tasks)


@app.route('/admin')
def admin():
    """Render the administration page listing all tasks."""
    tasks = load_tasks()
    return render_template('admin.html', tasks=tasks)


@app.route('/admin/new', methods=['GET', 'POST'])
def new_task():
    """Create a new task."""
    if request.method == 'POST':
        tasks = load_tasks()
        # Determine next ID
        next_id = max([task['id'] for task in tasks], default=0) + 1
        new_task = {
            'id': next_id,
            'nombre': request.form['nombre'],
            'categoria': request.form['categoria'],
            'descripcion': request.form['descripcion'],
            'url': request.form['url']
        }
        tasks.append(new_task)
        save_tasks(tasks)
        return redirect(url_for('admin'))
    return render_template('form.html', task=None)


@app.route('/admin/edit/<int:task_id>', methods=['GET', 'POST'])
def edit_task(task_id):
    """Edit an existing task."""
    tasks = load_tasks()
    task = next((t for t in tasks if t['id'] == task_id), None)
    if task is None:
        abort(404)
    if request.method == 'POST':
        # Update fields
        task['nombre'] = request.form['nombre']
        task['categoria'] = request.form['categoria']
        task['descripcion'] = request.form['descripcion']
        task['url'] = request.form['url']
        save_tasks(tasks)
        return redirect(url_for('admin'))
    return render_template('form.html', task=task)


@app.route('/admin/delete/<int:task_id>', methods=['POST'])
def delete_task(task_id):
    """Delete a task."""
    tasks = load_tasks()
    updated_tasks = [t for t in tasks if t['id'] != task_id]
    save_tasks(updated_tasks)
    return redirect(url_for('admin'))


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)